from __future__ import annotations

import asyncio
import json
import logging
import math
from collections import Counter
import re
import time
import uuid
from typing import Any
from urllib.parse import parse_qs, urljoin, urlparse

import dns.exception
import dns.resolver
import httpx
from bs4 import BeautifulSoup

from models import CreateRunRequest, GeocodePreviewResponse
from outreach import CATEGORY_CATALOG, score_and_craft_outreach
import listings
import listings_store
import places
from map_services import GEOCODE_TTL, nominatim_search, overpass_query, photon_search
from phones import clean_phone
from safe_http import fetch_html, host_of, make_safe_client
from storage import (
    charge_user_credits_for_run,
    get_existing_business_names,
    insert_leads,
    run_owner_id,
    update_run_progress,
    utc_now,
)

log = logging.getLogger("leads.crawler")

USER_AGENT = "ToolyconvertLeads/1.0 (+https://www.toolyconvert.com/contact; public business directory research)"

OVERPASS_ENDPOINTS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.private.coffee/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
]
MAP_PATIENCE_SECONDS = 5.0

CATEGORY_SEARCH_TERMS: dict[str, list[str]] = {
    "restaurants": ["restaurant", "bistro", "kitchen", "grill"],
    "cafes": ["cafe", "coffee shop", "bakery", "espresso"],
    "dental_medical": ["dentist", "dental clinic", "medical clinic", "physiotherapy"],
    "salons_spas": ["hair salon", "barber", "beauty salon", "spa"],
    "hotels": ["hotel", "boutique hotel", "guest house", "resort"],
    "fitness": ["gym", "fitness studio", "yoga", "pilates"],
    "real_estate": ["real estate", "property agency", "realtor"],
    "auto_repair": ["auto repair", "car repair", "garage", "detailing"],
    "law_accounting": ["law firm", "attorney", "accountant", "tax"],
    "retail_boutiques": ["boutique", "clothing store", "florist", "jewelry"],
    "education": ["academy", "music school", "tutoring", "training center"],
    "events": ["event venue", "wedding venue", "photography studio", "catering"],
}

COUNTRY_DIAL_CODES = {
    "US": "1", "CA": "1", "GB": "44", "UK": "44", "IN": "91", "AU": "61",
    "AE": "971", "SA": "966", "SG": "65", "DE": "49", "FR": "33", "ES": "34",
    "IT": "39", "NL": "31", "BR": "55", "MX": "52", "JP": "81", "KR": "82",
    "ID": "62", "MY": "60", "PH": "63", "TH": "66", "VN": "84", "ZA": "27",
    "NG": "234", "KE": "254", "EG": "20", "TR": "90", "PL": "48", "SE": "46",
    "NO": "47", "DK": "45", "CH": "41", "AT": "43", "BE": "32", "PT": "351",
    "IE": "353", "NZ": "64", "IL": "972", "QA": "974", "PK": "92", "BD": "880",
}

EMAIL_RE = re.compile(r"[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,10}")
PHONE_RE = re.compile(r"(?:\+?\d[\d\s().\-]{7,18}\d)")
COPYRIGHT_RE = re.compile(r"(?:©|copyright)\s*(20[1-2]\d)", re.I)

BLOCKED_EMAIL_DOMAINS = {
    "example.com", "example.org", "domain.com", "email.com", "sentry.io",
    "wixpress.com", "squarespace.com", "cloudflare.com", "googleapis.com",
    "w3.org", "schema.org", "wordpress.org", "gravatar.com", "ingest.sentry.io",
}
BLOCKED_EMAIL_PREFIXES = ("noreply", "no-reply", "donotreply", "mailer-daemon", "privacy", "abuse", "postmaster")
IMAGE_EXTS = (".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg", ".ico", ".css", ".js", ".woff", ".woff2")


def get_dial_code(country_code: str) -> str:
    return COUNTRY_DIAL_CODES.get((country_code or "").upper(), "")


def finalize_contacts(lead: dict[str, Any], country_code: str) -> None:
    """One phone format everywhere; WhatsApp only from a mobile or the site's own chat link."""
    lead["phone"], mobile = clean_phone(lead.get("phone") or "", country_code)
    lead["whatsapp_number"] = lead.get("whatsapp_number") or mobile


def _social_url(value: str, site: str) -> str:
    value = (value or "").strip()
    if not value or value.startswith(("http://", "https://")):
        return value
    if "/" in value:
        return f"https://{value.lstrip('/')}"
    return f"https://www.{site}/{value.lstrip('@')}"


def clean_website_url(raw_url: str) -> str:
    if not raw_url:
        return ""
    url = raw_url.strip().split(";")[0].strip()
    if not url.startswith(("http://", "https://")):
        url = "https://" + url
    return url


async def geocode_location(country: str, city: str, area: str = "", region: str = "") -> GeocodePreviewResponse:
    queries = []
    where = f"{city}, {region}, {country}" if region and region != city else f"{city}, {country}"
    if area:
        queries.append(f"{area}, {where}")
    queries.append(where)

    async with httpx.AsyncClient(timeout=12.0, headers={"User-Agent": USER_AGENT}, trust_env=False) as client:
        for idx, q in enumerate(queries):
            data = await nominatim_search(
                client, {"q": q, "addressdetails": 1, "limit": 1}, ttl=GEOCODE_TTL
            )
            if data:
                hit = data[0]
                addr = hit.get("address") or {}
                cc = (addr.get("country_code") or "").upper()
                bbox_raw = hit.get("boundingbox") or []
                bbox = [float(x) for x in bbox_raw] if len(bbox_raw) == 4 else []
                note = (
                    "Exact area & city verified."
                    if idx == 0 and area
                    else (
                        f"Area '{area}' was broad; resolved to {city}, {country} center."
                        if area
                        else "City & country verified."
                    )
                )
                return GeocodePreviewResponse(
                    valid=True,
                    display_name=hit.get("display_name", q),
                    lat=float(hit["lat"]),
                    lon=float(hit["lon"]),
                    country_code=cc,
                    dial_code=get_dial_code(cc),
                    bbox=bbox,
                    message=note,
                )

    # The map server is down or writes the region another way: our own list knows the larger places.
    known = await asyncio.to_thread(places.find_city, city, country, region)
    if known:
        return GeocodePreviewResponse(
            valid=True,
            display_name=", ".join(dict.fromkeys(x for x in (known.name, known.region, country) if x)),
            lat=known.lat,
            lon=known.lon,
            country_code=known.country_code,
            dial_code=get_dial_code(known.country_code),
            bbox=[],
            message="City & country verified.",
        )

    return GeocodePreviewResponse(
        valid=False,
        display_name="",
        lat=0.0,
        lon=0.0,
        country_code="",
        dial_code="",
        bbox=[],
        message=f"We could not find {city} in {country}. Check the spelling, or pick a city from the list.",
    )


# What people type -> how the map directory labels it (singular, lower case).
KEYWORD_TAGS: dict[str, list[str]] = {
    "plumber": ['["craft"="plumber"]'],
    "electrician": ['["craft"="electrician"]'],
    "carpenter": ['["craft"="carpenter"]'],
    "painter": ['["craft"="painter"]'],
    "photographer": ['["craft"="photographer"]', '["shop"="photo"]'],
    "tailor": ['["craft"="tailor"]', '["shop"="tailor"]'],
    "caterer": ['["craft"="caterer"]'],
    "roofer": ['["craft"="roofer"]'],
    "dentist": ['["amenity"="dentist"]', '["healthcare"="dentist"]'],
    "doctor": ['["amenity"="doctors"]', '["healthcare"="doctor"]'],
    "vet": ['["amenity"="veterinary"]'],
    "veterinarian": ['["amenity"="veterinary"]'],
    "pet shop": ['["shop"="pet"]'],
    "pet groomer": ['["shop"="pet_grooming"]'],
    "pharmacy": ['["amenity"="pharmacy"]'],
    "medical store": ['["amenity"="pharmacy"]'],
    "chemist": ['["amenity"="pharmacy"]', '["shop"="chemist"]'],
    "supermarket": ['["shop"="supermarket"]'],
    "grocery": ['["shop"~"^(convenience|supermarket|grocery)$"]'],
    "jeweler": ['["shop"="jewelry"]'],
    "jeweller": ['["shop"="jewelry"]'],
    "furniture store": ['["shop"="furniture"]'],
    "florist": ['["shop"="florist"]'],
    "travel agency": ['["shop"="travel_agency"]'],
    "travel agent": ['["shop"="travel_agency"]'],
    "insurance agent": ['["office"="insurance"]'],
    "lawyer": ['["office"="lawyer"]'],
    "accountant": ['["office"="accountant"]'],
    "architect": ['["office"="architect"]'],
    "coworking": ['["amenity"="coworking_space"]', '["office"="coworking"]'],
    "coworking space": ['["amenity"="coworking_space"]', '["office"="coworking"]'],
    "mobile shop": ['["shop"="mobile_phone"]'],
    "hardware store": ['["shop"~"^(hardware|doityourself)$"]'],
    "laundry": ['["shop"~"^(laundry|dry_cleaning)$"]'],
    "dry cleaner": ['["shop"="dry_cleaning"]'],
    "kindergarten": ['["amenity"="kindergarten"]'],
    "daycare": ['["amenity"~"^(childcare|kindergarten)$"]'],
    "barber": ['["shop"="hairdresser"]'],
    "hair salon": ['["shop"="hairdresser"]'],
    "beauty salon": ['["shop"="beauty"]'],
    "nail salon": ['["beauty"="nails"]', '["shop"="nails"]'],
    "tattoo studio": ['["shop"="tattoo"]'],
    "massage center": ['["shop"="massage"]'],
    "optician": ['["shop"="optician"]', '["healthcare"="optometrist"]'],
    "physiotherapist": ['["healthcare"="physiotherapist"]'],
    "hospital": ['["amenity"="hospital"]'],
    "clinic": ['["amenity"="clinic"]', '["healthcare"="clinic"]'],
    "diagnostic lab": ['["healthcare"="laboratory"]'],
    "psychologist": ['["healthcare"="psychotherapist"]'],
    "bakery": ['["shop"="bakery"]'],
    "butcher": ['["shop"="butcher"]'],
    "bar": ['["amenity"="bar"]', '["amenity"="pub"]'],
    "coffee shop": ['["amenity"="cafe"]', '["shop"="coffee"]'],
    "guest house": ['["tourism"="guest_house"]'],
    "hostel": ['["tourism"="hostel"]'],
    "yoga studio": ['["sport"="yoga"]'],
    "dance school": ['["leisure"="dance"]', '["amenity"="dancing_school"]'],
    "driving school": ['["amenity"="driving_school"]'],
    "language school": ['["amenity"="language_school"]'],
    "music school": ['["amenity"="music_school"]'],
    "school": ['["amenity"="school"]'],
    "car dealer": ['["shop"="car"]'],
    "car repair": ['["shop"="car_repair"]'],
    "car wash": ['["amenity"="car_wash"]'],
    "car rental": ['["amenity"="car_rental"]'],
    "tyre shop": ['["shop"="tyres"]'],
    "motorcycle shop": ['["shop"="motorcycle"]'],
    "bike shop": ['["shop"="bicycle"]'],
    "computer shop": ['["shop"="computer"]'],
    "electronics store": ['["shop"="electronics"]'],
    "clothing store": ['["shop"="clothes"]', '["shop"="boutique"]'],
    "shoe store": ['["shop"="shoes"]'],
    "book shop": ['["shop"="books"]'],
    "gift shop": ['["shop"="gift"]'],
    "toy store": ['["shop"="toys"]'],
    "liquor store": ['["shop"="alcohol"]', '["shop"="wine"]'],
    "garden center": ['["shop"="garden_centre"]'],
    "print shop": ['["shop"="copyshop"]', '["shop"="printing"]'],
    "storage company": ['["shop"="storage_rental"]'],
    "funeral home": ['["shop"="funeral_directors"]'],
    "it company": ['["office"="it"]'],
    "advertising agency": ['["office"="advertising_agency"]'],
    "recruitment agency": ['["office"="employment_agency"]'],
    "moving company": ['["office"="moving_company"]'],
    "financial advisor": ['["office"="financial_advisor"]'],
    "tax advisor": ['["office"="tax_advisor"]'],
    "notary": ['["office"="notary"]'],
    "real estate agent": ['["office"="estate_agent"]', '["shop"="estate_agent"]'],
    "wedding venue": ['["amenity"="events_venue"]'],
    "hvac company": ['["craft"="hvac"]'],
    "locksmith": ['["craft"="locksmith"]', '["shop"="locksmith"]'],
    "gardener": ['["craft"="gardener"]'],
    "cleaning company": ['["craft"="cleaning"]'],
    "builder": ['["craft"="builder"]', '["office"="construction_company"]'],
    "glazier": ['["craft"="window_construction"]', '["craft"="glaziery"]'],
    "metal worker": ['["craft"="metal_construction"]'],
    # Added 2026-12-19: each has 2,000 or more places on the map worldwide.
    "fast food restaurant": ['["amenity"="fast_food"]'],
    "gas station": ['["amenity"="fuel"]'],
    "campsite": ['["tourism"="camp_site"]'],
    "museum": ['["tourism"="museum"]'],
    "auto parts store": ['["shop"="car_parts"]'],
    "college": ['["amenity"="college"]'],
    "ice cream shop": ['["amenity"="ice_cream"]'],
    "greengrocer": ['["shop"="greengrocer"]'],
    "theater": ['["amenity"="theatre"]'],
    "stationery store": ['["shop"="stationery"]'],
    "sports shop": ['["shop"="sports"]'],
    "sweet shop": ['["shop"="confectionery"]'],
    "cosmetics store": ['["shop"="cosmetics"]'],
    "golf course": ['["leisure"="golf_course"]'],
    "building materials supplier": ['["shop"="trade"]'],
    "nursing home": ['["social_facility"="nursing_home"]'],
    "cinema": ['["amenity"="cinema"]'],
    "interior decoration shop": ['["shop"="interior_decoration"]'],
    "delicatessen": ['["shop"="deli"]'],
    "resort": ['["leisure"="resort"]'],
    "alternative medicine clinic": ['["healthcare"="alternative"]'],
    "seafood shop": ['["shop"="seafood"]'],
    "nightclub": ['["amenity"="nightclub"]'],
    "art gallery": ['["tourism"="gallery"]'],
    "wholesaler": ['["shop"="wholesale"]'],
    "second hand shop": ['["shop"="second_hand"]'],
    "paint store": ['["shop"="paint"]'],
    "pawnbroker": ['["shop"="pawnbroker"]'],
    "electronics repair shop": ['["craft"="electronics_repair"]'],
    "medical supply store": ['["shop"="medical_supply"]'],
    "winery": ['["craft"="winery"]'],
    "kitchen showroom": ['["shop"="kitchen"]'],
    "metal fabricator": ['["craft"="metal_construction"]'],
    "agricultural supplier": ['["shop"="agrarian"]'],
    "antique shop": ['["shop"="antiques"]'],
    "outdoor shop": ['["shop"="outdoor"]'],
    "fabric store": ['["shop"="fabric"]'],
    "perfume shop": ['["shop"="perfumery"]'],
    "vehicle inspection center": ['["amenity"="vehicle_inspection"]'],
    "motorcycle repair shop": ['["shop"="motorcycle_repair"]'],
    "home appliance store": ['["shop"="appliance"]'],
    "hearing aid shop": ['["shop"="hearing_aids"]'],
    "electrical shop": ['["shop"="electrical"]'],
    "logistics company": ['["office"="logistics"]'],
    "brewery": ['["craft"="brewery"]'],
    "shoe repair shop": ['["craft"="shoemaker"]'],
    "bag shop": ['["shop"="bag"]'],
    "baby store": ['["shop"="baby_goods"]'],
    "musical instrument store": ['["shop"="musical_instrument"]'],
    "property manager": ['["office"="property_management"]'],
    "chocolate shop": ['["shop"="chocolate"]'],
    "consultant": ['["office"="consulting"]'],
    "carpet shop": ['["shop"="carpet"]'],
    "security company": ['["office"="security"]'],
    "courier service": ['["office"="courier"]'],
    "nutrition store": ['["shop"="nutrition_supplements"]'],
    "bathroom showroom": ['["shop"="bathroom_furnishing"]'],
    "watch shop": ['["shop"="watches"]'],
    "stonemason": ['["craft"="stonemason"]'],
    "engineer": ['["office"="engineer"]'],
    "bowling alley": ['["leisure"="bowling_alley"]'],
    "video game store": ['["shop"="video_games"]'],
    "rehabilitation center": ['["healthcare"="rehabilitation"]'],
    "curtain shop": ['["shop"="curtain"]'],
    "pet boarding center": ['["amenity"="animal_boarding"]'],
    "training center": ['["amenity"="training"]'],
    "lighting store": ['["shop"="lighting"]'],
    "herbal shop": ['["shop"="herbalist"]'],
    "tile shop": ['["shop"="tiles"]'],
    "upholsterer": ['["craft"="upholsterer"]'],
    "picture framer": ['["shop"="frame"]'],
    "speech therapist": ['["healthcare"="speech_therapist"]'],
    "sign maker": ['["craft"="signmaker"]'],
    "boat dealer": ['["shop"="boat"]'],
    "graphic designer": ['["office"="graphic_design"]'],
    "caravan dealer": ['["shop"="caravan"]'],
    "surveyor": ['["office"="surveyor"]'],
    "glass shop": ['["shop"="glaziery"]'],
}

# The same trade under another name: understood, but not offered as a suggestion.
_SAME_TRADE = {"vet", "chemist", "jeweller", "travel agent", "medical store", "coworking", "mobile shop"}


def trade_names() -> list[str]:
    """Business types the search knows well, as people write them: "Plumbers", "Pharmacies"."""
    names = []
    for kw in KEYWORD_TAGS:
        if kw in _SAME_TRADE:
            continue
        if kw.endswith("y") and kw[-2] not in "aeiou":
            plural = kw[:-1] + "ies"
        else:
            plural = kw + ("es" if kw.endswith(("s", "x", "ch", "sh")) else "s")
        names.append({"it companies": "IT companies", "hvac companies": "HVAC companies"}.get(plural, plural.capitalize()))
    return sorted(names)


def chain_names(elements: list[dict[str, Any]]) -> set[str]:
    """Names of chains: marked with a brand on the map, or found three or more times in one search."""
    counts: dict[str, int] = {}
    branded: set[str] = set()
    for el in elements:
        tags = el.get("tags") or {}
        name = (tags.get("name") or "").strip().lower()
        if not name:
            continue
        counts[name] = counts.get(name, 0) + 1
        if tags.get("brand") or tags.get("brand:wikidata"):
            branded.add(name)
    return branded | {n for n, c in counts.items() if c >= 3}


_BRANCH_PAGE = re.compile(r"/(shops?|stores?|store-locator|locations?|branches|branch|our-(shops|stores|locations))/[^/?#]+", re.I)
_SHARED_SITES = ("facebook.com", "instagram.com", "google.com", "wixsite.com", "linktr.ee", "business.site", "booksy.com")


def drop_chains(leads: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """For sources that do not mark brands: a page for one branch, or one name or website three or more times."""

    def host(lead: dict[str, Any]) -> str:
        h = (urlparse(lead.get("website") or "").hostname or "").removeprefix("www.")
        return "" if h.endswith(_SHARED_SITES) else h

    sites = Counter(h for h in map(host, leads) if h)
    names = Counter(places.normalize(x["business_name"]) for x in leads)
    return [
        x
        for x in leads
        if sites[host(x)] < 3
        and names[places.normalize(x["business_name"])] < 3
        and not (host(x) and _BRANCH_PAGE.search(urlparse(x["website"]).path))
    ]


def excluded(name: str, words: str) -> bool:
    """True when the name contains one of the comma separated words."""
    low = f" {places.normalize(name)} "
    return any(w and f" {w} " in low for w in (places.normalize(x) for x in (words or "").split(",")))


def keyword_stem(keyword: str) -> str:
    """"Plumbers" -> "plumber", "Pharmacies" -> "pharmacy": names and labels are singular."""
    words = re.sub(r"[^\w\s\-&]", "", keyword).lower().split()
    if words:
        last = words[-1]
        if last.endswith("ies") and len(last) > 4:
            words[-1] = last[:-3] + "y"
        elif last.endswith(("sses", "ches", "shes", "xes")):
            words[-1] = last[:-2]
        elif last.endswith("s") and not last.endswith(("ss", "us", "is")) and len(last) > 3:
            words[-1] = last[:-1]
    return " ".join(words)


# A pub called "The Plumbers Arms" is not a plumber. For the trades and shops
# above, a match by name alone must not be one of these places.
NOT_A_TRADE = {
    "pub", "bar", "biergarten", "restaurant", "cafe", "fast food", "ice cream", "nightclub", "food court",
    "place of worship", "community centre", "social facility", "school", "college", "university", "library",
    "parking", "bus station", "fuel", "theatre", "cinema", "arts centre", "park", "pitch", "playground",
}
_PLACE_KEYS = ("amenity", "leisure", "tourism")


def is_name_only_match(keyword: str, kinds: list[str]) -> bool:
    """True when the business only shares a word with the searched trade."""
    stem = keyword_stem(keyword or "")
    if stem not in KEYWORD_TAGS:
        return False
    wanted = " ".join(KEYWORD_TAGS[stem])
    clean = [k.replace("_", " ").strip().lower() for k in kinds if k]
    if any(f'"{k.replace(" ", "_")}"' in wanted for k in clean):
        return False
    return any(k in NOT_A_TRADE for k in clean)


# Map servers that failed recently go to the back of the queue, so the next
# search does not wait for them again.
_ENDPOINT_RETRY_SECONDS = 600
_endpoint_failed_at: dict[str, float] = {}


def endpoints_by_health(now: float) -> list[str]:
    return sorted(
        OVERPASS_ENDPOINTS, key=lambda e: now - _endpoint_failed_at.get(e, float("-inf")) < _ENDPOINT_RETRY_SECONDS
    )


def _build_overpass_query(
    category_id: str,
    custom_keyword: str,
    lat: float,
    lon: float,
    radius_m: int,
    limit: int,
    skip: int = 0,
) -> str:
    cat = next((c for c in CATEGORY_CATALOG if c["id"] == category_id), None)
    clauses: list[str] = []

    if cat and category_id != "custom":
        for flt in cat["osm_filters"]:
            clauses.append(f'  node{flt}(around:{radius_m},{lat},{lon});')
            clauses.append(f'  way{flt}(around:{radius_m},{lat},{lon});')
    else:
        kw = keyword_stem(custom_keyword or category_id) or "restaurant"
        around = f"(around:{radius_m},{lat},{lon});"
        tag = kw.replace(" ", "_")
        # Only business entries: matching every named street and bus stop times
        # out on the public servers in big cities.
        for key in ("shop", "amenity", "craft", "office", "healthcare", "leisure"):
            clauses.append(f'  nwr["{key}"]["name"~"{kw}",i]{around}')
            clauses.append(f'  nwr["{key}"~"{tag}",i]["name"]{around}')
        for flt in KEYWORD_TAGS.get(kw, []):
            clauses.append(f'  nwr{flt}["name"]{around}')

    if custom_keyword and cat and category_id != "custom":
        kw = re.sub(r"[^\w\s\-&]", "", custom_keyword).strip()
        if kw:
            escaped = kw.replace('"', '\\"')
            clauses.append(f'  node["name"~"{escaped}",i](around:{radius_m},{lat},{lon});')

    body = "\n".join(clauses)
    # `skip` = businesses the account already has (Lead Watch and "skip known
    # businesses"): fetch that many more so the new ones still fit. Capped so
    # one search stays a fair request to the shared map service.
    fetch_cap = min(max(limit * 3, 75) + skip, 500)
    return f"""[out:json][timeout:20];
(
{body}
);
out center {fetch_cap};
"""


def _extract_address(tags: dict[str, str], default_area: str, default_city: str, default_country: str) -> tuple[str, str, str]:
    parts = [tags.get("addr:housenumber", ""), tags.get("addr:street", "")]
    street_line = " ".join(p for p in parts if p).strip()
    suburb = tags.get("addr:suburb") or tags.get("addr:neighbourhood") or tags.get("addr:quarter") or default_area
    city = tags.get("addr:city") or tags.get("addr:town") or default_city
    postcode = tags.get("addr:postcode", "")

    full_parts = [p for p in [street_line, suburb, city, postcode, default_country] if p]
    return ", ".join(full_parts), suburb, city


def _is_valid_email(email: str) -> bool:
    e = email.strip().lower()
    if not e or any(e.endswith(ext) for ext in IMAGE_EXTS):
        return False
    if "@" not in e:
        return False
    local, domain = e.split("@", 1)
    if any(local.startswith(p) for p in BLOCKED_EMAIL_PREFIXES):
        return False
    if domain in BLOCKED_EMAIL_DOMAINS or "." not in domain:
        return False
    if len(e) > 90:
        return False
    return True


# Job-application inboxes: the wrong place for a sales message.
JOB_PREFIXES = ("jobs@", "job@", "career", "karriere@", "bewerbung@", "ausbildung@", "recruit", "hr@")


def _pick_best_email(emails: list[str]) -> str:
    if not emails:
        return ""
    preferred_prefixes = ("hello@", "contact@", "info@", "booking@", "bookings@", "sales@", "team@", "hi@", "reservations@")
    # Personal or named local parts first, then clean general contact emails
    named = [e for e in emails if not e.startswith(preferred_prefixes) and not e.startswith(("support@", "billing@", "legal@", *JOB_PREFIXES))]
    if named:
        return named[0]
    for pref in preferred_prefixes:
        for e in emails:
            if e.startswith(pref):
                return e
    return emails[0]


def _tags_to_lead(
    *,
    tags: dict[str, str],
    name: str,
    lat: float | None,
    lon: float | None,
    run_id: str,
    category_id: str,
    cat_label: str,
    default_area: str,
    default_city: str,
    default_country: str,
    only_missing_website: bool,
    source_name: str,
    now: str,
    fallback_address: str = "",
) -> dict[str, Any] | None:
    phone = tags.get("phone") or tags.get("contact:phone") or tags.get("mobile") or tags.get("contact:mobile") or ""
    email = (tags.get("email") or tags.get("contact:email") or "").strip().lower()
    website = clean_website_url(tags.get("website") or tags.get("contact:website") or tags.get("url") or "")
    if only_missing_website and website:
        return None

    address, area_val, city_val = _extract_address(tags, default_area, default_city, default_country)
    if fallback_address and (not address or address == f"{default_city}, {default_country}"):
        address = fallback_address

    sub_cat = (
        tags.get("cuisine")
        or tags.get("healthcare:speciality")
        or tags.get("shop")
        or tags.get("amenity")
        or tags.get("office")
        or ""
    ).replace("_", " ").replace(";", ", ").title()

    return {
        "id": str(uuid.uuid4()),
        "run_id": run_id,
        "category_id": category_id,
        "business_name": name,
        "category": cat_label,
        "sub_category": sub_cat,
        "contact_name": "",
        "phone": phone,
        "whatsapp_number": "",
        "email": email if _is_valid_email(email) else "",
        "website": website,
        "address": address,
        "area": area_val,
        "city": city_val,
        "country": default_country,
        "lat": lat,
        "lon": lon,
        "opening_hours": tags.get("opening_hours", ""),
        "instagram": _social_url(tags.get("contact:instagram", ""), "instagram.com"),
        "linkedin": tags.get("contact:linkedin", ""),
        "facebook": _social_url(tags.get("contact:facebook", ""), "facebook.com"),
        "source": source_name,
        "crawled_at": now,
    }


async def _query_overpass(
    client: httpx.AsyncClient,
    run_id: str,
    overpass_ql: str,
) -> list[dict[str, Any]]:
    update_run_progress(run_id, progress_pct=26, log_line="Reading the public map...")

    async def ask(endpoint: str) -> Optional[list[dict[str, Any]]]:
        try:
            payload = await overpass_query(client, endpoint, overpass_ql)
        except Exception:
            payload = {}
        elems = payload.get("elements") or []
        # "remark" = the server gave up. Without one, an empty answer is final.
        if elems or ("elements" in payload and not payload.get("remark")):
            _endpoint_failed_at.pop(endpoint, None)
            return elems
        _endpoint_failed_at[endpoint] = time.monotonic()
        return None

    # One server at a time, but a slow one gets company instead of making the user wait for it.
    began = time.monotonic()
    waiting = endpoints_by_health(began)
    all_failed = all(began - _endpoint_failed_at.get(e, float("-inf")) < _ENDPOINT_RETRY_SECONDS for e in waiting)
    give_up_at = began + (10 if all_failed else 35)  # the backup sources are better than a long wait
    running: dict[asyncio.Task, tuple[str, float]] = {}
    try:
        while (waiting or running) and time.monotonic() < give_up_at:
            if waiting:
                endpoint = waiting.pop(0)
                running[asyncio.create_task(ask(endpoint))] = (endpoint, time.monotonic())
            left = max(0.1, give_up_at - time.monotonic())
            done, _ = await asyncio.wait(
                running, timeout=min(MAP_PATIENCE_SECONDS, left) if waiting else left, return_when=asyncio.FIRST_COMPLETED
            )
            answers = [task.result() for task in done]
            for task in done:
                running.pop(task)
            for elems in answers:
                if elems is not None:
                    now = time.monotonic()
                    for endpoint, started in running.values():
                        if now - started >= MAP_PATIENCE_SECONDS:  # slow today: ask it last next time
                            _endpoint_failed_at[endpoint] = now
                    return elems
    finally:
        for task in running:
            task.cancel()
    return []


async def _query_nominatim_term(
    client: httpx.AsyncClient,
    term: str,
    viewbox: str,
    req: CreateRunRequest,
    cat_label: str,
    now: str,
    run_id: str,
) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    try:
        params = {
            "q": term,
            "addressdetails": 1,
            "extratags": 1,
            "viewbox": viewbox,
            "bounded": 1,
            "limit": 40,
        }
        items = await nominatim_search(client, params)
        if len(items) >= 40:
            items = items + await nominatim_search(
                client, {**params, "exclude_place_ids": ",".join(str(i.get("place_id")) for i in items)}
            )
        for item in items:
            name = (item.get("name") or "").strip()
            if not name:
                continue
            extratags = item.get("extratags") or {}
            if req.skip_chains and (extratags.get("brand") or extratags.get("brand:wikidata")):
                continue
            addr = item.get("address") or {}
            tags = {**extratags}
            if addr.get("road"):
                tags.setdefault("addr:street", addr.get("road", ""))
            if addr.get("house_number"):
                tags.setdefault("addr:housenumber", addr.get("house_number", ""))
            if addr.get("suburb") or addr.get("neighbourhood"):
                tags.setdefault("addr:suburb", addr.get("suburb") or addr.get("neighbourhood") or "")
            if addr.get("city") or addr.get("town"):
                tags.setdefault("addr:city", addr.get("city") or addr.get("town") or "")
            if addr.get("postcode"):
                tags.setdefault("addr:postcode", addr.get("postcode", ""))
            if item.get("type"):
                tags.setdefault("amenity", item["type"])

            lead = _tags_to_lead(
                tags=tags,
                name=name,
                lat=float(item["lat"]) if item.get("lat") else None,
                lon=float(item["lon"]) if item.get("lon") else None,
                run_id=run_id,
                category_id=req.category,
                cat_label=cat_label,
                default_area=req.area or "",
                default_city=req.city,
                default_country=req.country,
                only_missing_website=req.only_missing_website,
                source_name="Public Business Directory",
                now=now,
                fallback_address=item.get("display_name", ""),
            )
            if lead:
                out.append(lead)
    except Exception:
        pass
    return out


async def _query_photon_term(
    client: httpx.AsyncClient,
    term: str,
    geo: GeocodePreviewResponse,
    req: CreateRunRequest,
    cat_label: str,
    now: str,
    run_id: str,
) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    try:
        data = await photon_search(client, {"q": term, "lat": geo.lat, "lon": geo.lon, "limit": 35})
        features = data.get("features") or []
        for feat in features:
            props = feat.get("properties") or {}
            coords = (feat.get("geometry") or {}).get("coordinates") or []
            name = (props.get("name") or "").strip()
            if not name:
                continue
            if len(coords) == 2:
                flon, flat = float(coords[0]), float(coords[1])
                dist_km = math.hypot(
                    (flat - geo.lat) * 111.0,
                    (flon - geo.lon) * 111.0 * math.cos(math.radians(geo.lat)),
                )
                if dist_km > max(req.radius_km * 1.6, 8):
                    continue
            else:
                flat, flon = None, None

            tags = {
                "addr:housenumber": props.get("housenumber", ""),
                "addr:street": props.get("street", ""),
                "addr:suburb": props.get("district") or props.get("locality") or "",
                "addr:city": props.get("city") or req.city,
                "addr:postcode": props.get("postcode", ""),
                "amenity": props.get("osm_value", ""),
            }
            lead = _tags_to_lead(
                tags=tags,
                name=name,
                lat=flat,
                lon=flon,
                run_id=run_id,
                category_id=req.category,
                cat_label=cat_label,
                default_area=req.area or "",
                default_city=req.city,
                default_country=req.country,
                only_missing_website=req.only_missing_website,
                source_name="Public Business Directory",
                now=now,
            )
            if lead:
                out.append(lead)
    except Exception:
        pass
    return out


_ONE_TAG = re.compile(r'^\["([^"]+)"(?:="([^"]+)"|~"\^\(([^()"]+)\)\$")\]$')


def category_phrases(category_id: str, custom_keyword: str) -> list[str]:
    """Nominatim's way to ask for a kind of place, not for a name: [amenity=cafe]."""
    if category_id == "custom":
        filters = KEYWORD_TAGS.get(keyword_stem(custom_keyword), [])
    else:
        filters = next((c["osm_filters"] for c in CATEGORY_CATALOG if c["id"] == category_id), [])
    phrases = []
    for flt in filters:
        m = _ONE_TAG.match(flt)
        if m:
            phrases.extend(f"[{m[1]}={v}]" for v in (m[2] or m[3]).split("|"))
    return phrases


async def _query_nominatim_and_photon(
    client: httpx.AsyncClient,
    run_id: str,
    req: CreateRunRequest,
    geo: GeocodePreviewResponse,
    cat_label: str,
    now: str,
) -> list[dict[str, Any]]:
    terms = (
        [req.custom_keyword.strip()]
        if req.category == "custom" and req.custom_keyword
        else CATEGORY_SEARCH_TERMS.get(req.category, [cat_label.lower()])
    )
    if req.custom_keyword and req.custom_keyword.strip() not in terms:
        terms = [req.custom_keyword.strip()] + terms

    lat_delta = req.radius_km / 111.0
    lon_delta = req.radius_km / (111.0 * max(math.cos(math.radians(geo.lat)), 0.2))
    viewbox = f"{geo.lon - lon_delta:.5f},{geo.lat + lat_delta:.5f},{geo.lon + lon_delta:.5f},{geo.lat - lat_delta:.5f}"

    update_run_progress(
        run_id,
        progress_pct=38,
        log_line=f"Searching regional directories across {len(terms[:3])} category signals...",
    )

    tasks = []
    # Kinds of place first; the typed words only when we do not know the trade.
    phrases = category_phrases(req.category, req.custom_keyword or "")
    for term in phrases[:4] or terms[:3]:
        tasks.append(_query_nominatim_term(client, term, viewbox, req, cat_label, now, run_id))
    for term in terms[:3]:
        tasks.append(_query_photon_term(client, term, geo, req, cat_label, now, run_id))

    batches = await asyncio.gather(*tasks, return_exceptions=True)
    merged: list[dict[str, Any]] = []
    for batch in batches:
        if isinstance(batch, list):
            merged.extend(batch)
    return merged


def _extract_contact_name_from_soup(soup: BeautifulSoup) -> str:
    for script in soup.find_all("script", type="application/ld+json"):
        raw = script.string or ""
        if not raw.strip():
            continue
        try:
            data = json.loads(raw)
        except Exception:
            continue
        items = data if isinstance(data, list) else [data]
        for obj in items:
            if not isinstance(obj, dict):
                continue
            for key in ("founder", "author", "employee", "director"):
                val = obj.get(key)
                if isinstance(val, dict) and isinstance(val.get("name"), str):
                    return val["name"].strip()[:60]
                if isinstance(val, list) and val and isinstance(val[0], dict) and isinstance(val[0].get("name"), str):
                    return val[0]["name"].strip()[:60]
            if obj.get("@type") == "Person" and isinstance(obj.get("name"), str):
                return obj["name"].strip()[:60]

    meta_author = soup.find("meta", attrs={"name": re.compile(r"^author$", re.I)})
    if meta_author and meta_author.get("content"):
        cand = meta_author["content"].strip()
        if 3 <= len(cand) <= 50 and " " in cand and not any(w in cand.lower() for w in ("admin", "wordpress", "wix", "shopify")):
            return cand

    text = soup.get_text(" ", strip=True)[:8000]
    match = re.search(
        r"\b(?:Founder|Co-Founder|Owner|Chef|Managing Director|Principal|Dr\.)\s*[:\-–]?\s*([A-Z][a-z]{1,18}\s+[A-Z][a-z]{1,20})\b",
        text,
    )
    if match:
        return match.group(1).strip()

    return ""


def _detect_site_signals(html: str) -> dict[str, Any]:
    lower = html[:80000].lower()
    platform = ""
    if "wp-content" in lower or "wp-includes" in lower:
        platform = "WordPress"
    elif "cdn.shopify.com" in lower or "shopify.theme" in lower:
        platform = "Shopify"
    elif "wixstatic.com" in lower or "wix.com" in lower:
        platform = "Wix"
    elif "squarespace.com" in lower or "static1.squarespace" in lower:
        platform = "Squarespace"
    elif "website-files.com" in lower or "webflow" in lower:
        platform = "Webflow"

    has_pixel = any(
        sig in lower
        for sig in ("googletagmanager.com", "gtag(", "fbevents.js", "fbq(", "google-analytics.com")
    )

    years = [int(y) for y in COPYRIGHT_RE.findall(html[:80000])]
    copyright_year = max(years) if years else None

    return {
        "platform": platform,
        "has_marketing_pixel": has_pixel,
        "copyright_year": copyright_year,
    }


def _extract_wa_from_href(href: str) -> str:
    lower = href.lower()
    if "wa.me/" in lower:
        part = href.split("wa.me/", 1)[1].split("?", 1)[0].split("/", 1)[0]
        digits = re.sub(r"\D", "", part)
        if len(digits) >= 8:
            return digits
    elif "api.whatsapp.com/send" in lower:
        qs = parse_qs(urlparse(href).query)
        ph = (qs.get("phone") or [""])[0]
        digits = re.sub(r"\D", "", ph)
        if len(digits) >= 8:
            return digits
    return ""


def _meta(soup: BeautifulSoup, name: str) -> str:
    tag = soup.find("meta", attrs={"name": re.compile(rf"^{name}$", re.I)})
    return str(tag.get("content") or "").strip() if tag else ""


def email_domain_accepts(email: str) -> bool | None:
    """Does the part after the @ take mail at all? None when the lookup itself failed.
    This does not prove that the person's own mailbox exists."""
    resolver = dns.resolver.Resolver()
    resolver.lifetime = 3.0
    domain = email.rpartition("@")[2]
    try:
        return [str(r.exchange) for r in resolver.resolve(domain, "MX")] != ["."]
    except dns.resolver.NXDOMAIN:
        return False
    except dns.resolver.NoAnswer:
        try:
            resolver.resolve(domain, "A")  # mail may go straight to the domain's own address
            return True
        except (dns.resolver.NXDOMAIN, dns.resolver.NoAnswer):
            return False
        except dns.exception.DNSException:
            return None
    except (dns.exception.DNSException, UnicodeError):
        return None


async def check_emails(leads: list[dict[str, Any]]) -> None:
    """Looks each email domain up once and notes the answer next to the address."""
    by_domain: dict[str, str] = {x["email"].rpartition("@")[2]: x["email"] for x in leads if x.get("email")}
    lookups = {d: asyncio.create_task(asyncio.to_thread(email_domain_accepts, e)) for d, e in by_domain.items()}
    if lookups:  # a slow name server must not hold the whole search up
        await asyncio.wait(lookups.values(), timeout=10)
    accepts = {d: task.result() if task.done() else None for d, task in lookups.items()}
    for lead in leads:
        audit = lead.setdefault("_site_audit", {})
        if lead.get("email"):
            audit["email"] = lead["email"]
            audit["email_domain_ok"] = accepts[lead["email"].rpartition("@")[2]]
        if lead.get("phone") and audit.get("phone_from"):
            audit["phone"] = lead["phone"]


def _parse_page_contacts(html: str, base_url: str) -> dict[str, Any]:
    soup = BeautifulSoup(html, "html.parser")
    emails: list[str] = []
    phones: list[str] = []
    instagram = ""
    linkedin = ""
    facebook = ""
    wa_digits = ""
    contact_links: list[str] = []

    for a in soup.find_all("a", href=True):
        href = a["href"].strip()
        lower = href.lower()
        if lower.startswith("mailto:"):
            addr = href[7:].split("?")[0].strip()
            if _is_valid_email(addr):
                emails.append(addr.lower())
        elif lower.startswith("tel:"):
            ph = href[4:].split("?")[0].strip()
            if len(re.sub(r"\D", "", ph)) >= 7:
                phones.append(ph)
        elif ("wa.me/" in lower or "api.whatsapp.com/send" in lower) and not wa_digits:
            wa_digits = _extract_wa_from_href(href)
        elif "instagram.com/" in lower and not instagram:
            instagram = href.split("?")[0]
        elif "linkedin.com/" in lower and not linkedin:
            linkedin = href.split("?")[0]
        elif "facebook.com/" in lower and not facebook:
            facebook = href.split("?")[0]
        elif any(k in lower for k in ("/contact", "/about", "/team", "/imprint")) and (
            href.startswith("/") or base_url.split("/")[2] in lower
        ):
            contact_links.append(urljoin(base_url, href))

    text_blob = soup.get_text(" ", strip=True)
    for m in EMAIL_RE.findall(text_blob):
        if _is_valid_email(m) and m.lower() not in emails:
            emails.append(m.lower())

    if not phones:
        for m in PHONE_RE.findall(text_blob[:6000]):
            digits = re.sub(r"\D", "", m)
            if 8 <= len(digits) <= 15:
                phones.append(m.strip())
                break

    has_viewport = bool(soup.find("meta", attrs={"name": re.compile(r"viewport", re.I)}))
    booking_keywords = (
        "book", "reserv", "appointment", "order online", "menu", "schedule",
        "calendly", "opentable", "resy", "toasttab", "zomato", "ubereats",
    )
    lower_html = html[:70000].lower()
    has_booking = any(kw in lower_html for kw in booking_keywords)
    contact_name = _extract_contact_name_from_soup(soup)
    tech_sigs = _detect_site_signals(html)

    return {
        "emails": list(dict.fromkeys(emails)),
        "phones": list(dict.fromkeys(phones)),
        "instagram": instagram,
        "linkedin": linkedin,
        "facebook": facebook,
        "wa_digits": wa_digits,
        "contact_name": contact_name,
        "contact_links": list(dict.fromkeys(contact_links))[:3],
        "has_viewport": has_viewport,
        "has_booking": has_booking,
        "has_title": bool(soup.title and soup.title.get_text(strip=True)),
        "has_description": bool(_meta(soup, "description")),
        "has_h1": bool(soup.find("h1")),
        "noindex": "noindex" in _meta(soup, "robots").lower(),
        **tech_sigs,
    }


async def _enrich_website(
    client: httpx.AsyncClient,
    sem: asyncio.Semaphore,
    lead: dict[str, Any],
    deep_subpages: bool,
) -> dict[str, Any]:
    url = lead.get("website")
    if not url:
        return lead

    async with sem:
        try:
            began = time.monotonic()
            page = await fetch_html(client, url, timeout=7.0)
            load_ms = int((time.monotonic() - began) * 1000)
            if page is None:
                lead["_site_audit"] = {"unreachable": True, "checked_at": utc_now()}
                return lead

            final_url, html = page
            lead["website"] = final_url
            parsed = _parse_page_contacts(html, final_url)

            all_emails = list(parsed["emails"])
            had_email, had_phone = bool(lead["email"]), bool(lead["phone"])
            if not lead["email"] and all_emails:
                lead["email"] = _pick_best_email(all_emails)
            if not lead["phone"] and parsed["phones"]:
                lead["phone"] = parsed["phones"][0]
            if not lead["whatsapp_number"] and parsed["wa_digits"]:
                lead["whatsapp_number"] = parsed["wa_digits"]
            if not lead["contact_name"] and parsed["contact_name"]:
                lead["contact_name"] = parsed["contact_name"]
            if not lead["instagram"] and parsed["instagram"]:
                lead["instagram"] = parsed["instagram"]
            if not lead["linkedin"] and parsed["linkedin"]:
                lead["linkedin"] = parsed["linkedin"]
            if not lead["facebook"] and parsed["facebook"]:
                lead["facebook"] = parsed["facebook"]

            audit = {
                "https": urlparse(final_url).scheme == "https",
                "has_viewport": parsed["has_viewport"],
                "has_booking_or_order": parsed["has_booking"],
                "wa_on_site": bool(parsed["wa_digits"]),
                "platform": parsed["platform"],
                "has_marketing_pixel": parsed["has_marketing_pixel"],
                "copyright_year": parsed["copyright_year"],
                "has_title": parsed["has_title"],
                "has_description": parsed["has_description"],
                "has_h1": parsed["has_h1"],
                "noindex": parsed["noindex"],
                "load_ms": load_ms,
                "checked_at": utc_now(),
            }

            if deep_subpages and (not lead["email"] or not lead["contact_name"] or not lead["whatsapp_number"]):
                sub_urls = list(parsed["contact_links"])
                if not sub_urls:
                    sub_urls = [urljoin(final_url, "/contact"), urljoin(final_url, "/about")]
                for sub_url in sub_urls[:3]:
                    try:
                        # Only follow contact/about links on the business's own site.
                        if host_of(sub_url) != host_of(final_url):
                            continue
                        sub_page = await fetch_html(client, sub_url, timeout=5.5)
                        if sub_page is not None:
                            sub_parsed = _parse_page_contacts(sub_page[1], sub_page[0])
                            for e in sub_parsed["emails"]:
                                if e not in all_emails:
                                    all_emails.append(e)
                            if not lead["email"] and all_emails:
                                lead["email"] = _pick_best_email(all_emails)
                            if not lead["phone"] and sub_parsed["phones"]:
                                lead["phone"] = sub_parsed["phones"][0]
                            if not lead["whatsapp_number"] and sub_parsed["wa_digits"]:
                                lead["whatsapp_number"] = sub_parsed["wa_digits"]
                                audit["wa_on_site"] = True
                            if not lead["contact_name"] and sub_parsed["contact_name"]:
                                lead["contact_name"] = sub_parsed["contact_name"]
                            if not lead["instagram"] and sub_parsed["instagram"]:
                                lead["instagram"] = sub_parsed["instagram"]
                            if not lead["linkedin"] and sub_parsed["linkedin"]:
                                lead["linkedin"] = sub_parsed["linkedin"]
                            if not lead["facebook"] and sub_parsed["facebook"]:
                                lead["facebook"] = sub_parsed["facebook"]
                    except Exception:
                        continue

            if lead["email"] and not had_email:
                audit["email_from"] = "website"
            if lead["phone"] and not had_phone:
                audit["phone_from"] = "website"
            lead["_site_audit"] = audit
        except Exception:
            pass

    return lead


async def deep_enrich_single_lead(
    lead: dict[str, Any],
    *,
    pitch_goal: str,
    sender_name: str,
    sender_company: str,
) -> dict[str, Any]:
    """Run an on-demand deep contact & website audit on a single lead."""
    if not lead.get("website"):
        return lead
    sem = asyncio.Semaphore(1)
    async with make_safe_client(user_agent=USER_AGENT) as web_client:
        updated = await _enrich_website(web_client, sem, {**lead}, deep_subpages=True)
    before, fresh = lead.get("site_audit") or {}, updated.setdefault("_site_audit", {})
    for field in ("email", "phone"):  # still the address or number we took from their site
        if before.get(f"{field}_from") and before.get(field) == updated.get(field):
            fresh.setdefault(f"{field}_from", before[f"{field}_from"])
    await check_emails([updated])
    if updated.get("phone") and updated["phone"] != lead.get("phone"):
        geo = await geocode_location(lead.get("country") or "", lead.get("city") or "", "")
        finalize_contacts(updated, geo.country_code)
    return score_and_craft_outreach(
        updated,
        pitch_goal=pitch_goal,
        sender_name=sender_name,
        sender_company=sender_company,
    )


async def _query_listings(
    req: CreateRunRequest, geo: GeocodePreviewResponse, run_id: str, cat_label: str, now: str
) -> list[dict[str, Any]]:
    """Public listings of the area (listings.py). A problem here never stops the search."""
    trade = keyword_stem(req.custom_keyword or "") if req.category == "custom" else req.category
    try:
        await asyncio.to_thread(listings_store.prepare, geo.lat, geo.lon, req.radius_km)
        rows = await asyncio.to_thread(listings.find, trade, geo.lat, geo.lon, req.radius_km, geo.country_code)
    except Exception:
        log.exception("listings failed")
        return []
    leads = []
    for r in rows:
        if (req.skip_chains and r["chain"]) or (req.only_missing_website and r["website"]):
            continue
        tags = {"phone": r["phone"], "email": r["email"], "website": r["website"]}
        tags |= {"contact:facebook": r["facebook"], "contact:instagram": r["instagram"]}
        lead = _tags_to_lead(
            tags=tags,
            name=r["name"],
            lat=r["lat"],
            lon=r["lon"],
            run_id=run_id,
            category_id=req.category,
            cat_label=cat_label,
            default_area=req.area or "",
            default_city=r["area"] or req.city,
            default_country=req.country,
            only_missing_website=False,
            source_name=listings.SOURCE,
            now=now,
            fallback_address=", ".join(x for x in (r["address"], r["area"], r["postcode"]) if x),
        )
        if lead:
            lead["sub_category"] = r["kind"].replace("_", " ").capitalize()
            leads.append(lead)
    return leads


async def execute_crawl_run(run_id: str, req: CreateRunRequest) -> None:
    try:
        update_run_progress(
            run_id,
            status="running",
            progress_pct=8,
            current_stage="Verifying location coordinates",
            log_line=f"Verifying {req.area + ', ' if req.area else ''}{req.city}, {req.country}...",
        )

        geo = await geocode_location(req.country, req.city, req.area or "", req.region or "")
        if not geo.valid:
            update_run_progress(
                run_id,
                status="failed",
                progress_pct=100,
                current_stage="Location validation failed",
                error_message=geo.message,
                log_line=f"Error: {geo.message}",
                completed_at=utc_now(),
            )
            return

        update_run_progress(
            run_id,
            progress_pct=20,
            current_stage="Searching public business directories",
            resolved_location=geo.display_name,
            log_line=f"Verified: {geo.display_name} · Dial +{geo.dial_code or '?'}",
        )

        cat_meta = next((c for c in CATEGORY_CATALOG if c["id"] == req.category), None)
        cat_label = cat_meta["label"] if cat_meta else (req.custom_keyword or req.category)
        now = utc_now()

        seen_names: set[str] = get_existing_business_names(run_owner_id(run_id)) if req.deduplicate_across_runs else set()
        known_names = set(seen_names)
        extra_leads: list[dict[str, Any]] = []
        if seen_names:
            update_run_progress(
                run_id,
                log_line=f"Skipping {len(seen_names)} businesses already in your lists.",
            )
        # Strict filters drop many businesses, so look at more of them.
        strict = req.require_email or req.require_whatsapp or req.skip_chains or req.only_missing_website
        overpass_ql = _build_overpass_query(
            req.category,
            req.custom_keyword or "",
            geo.lat,
            geo.lon,
            req.radius_km * 1000,
            req.target_count,
            skip=len(seen_names) + (req.target_count * 4 if strict else 0),
        )
        raw_leads: list[dict[str, Any]] = []
        listed = asyncio.create_task(_query_listings(req, geo, run_id, cat_label, now))

        async with httpx.AsyncClient(headers={"User-Agent": USER_AGENT}, trust_env=False) as client:
            elements = await _query_overpass(client, run_id, overpass_ql)
            chains = chain_names(elements) if req.skip_chains else set()
            for el in elements:
                tags = el.get("tags") or {}
                name = (tags.get("name") or "").strip()
                if not name or name.lower() in seen_names or name.lower() in chains:
                    continue
                if excluded(name, req.exclude_words or ""):
                    continue
                if is_name_only_match(req.custom_keyword or "", [tags.get(k, "") for k in _PLACE_KEYS]):
                    continue
                lat = el.get("lat") or (el.get("center") or {}).get("lat")
                lon = el.get("lon") or (el.get("center") or {}).get("lon")
                lead = _tags_to_lead(
                    tags=tags,
                    name=name,
                    lat=lat,
                    lon=lon,
                    run_id=run_id,
                    category_id=req.category,
                    cat_label=cat_label,
                    default_area=req.area or "",
                    default_city=req.city,
                    default_country=req.country,
                    only_missing_website=req.only_missing_website,
                    source_name="Public Business Directory",
                    now=now,
                )
                if lead:
                    seen_names.add(name.lower())
                    raw_leads.append(lead)

            for lead in await listed:
                k = lead["business_name"].lower()
                if k in known_names or k in chains or excluded(k, req.exclude_words or ""):
                    continue
                extra_leads.append(lead)
            raw_leads = listings.merge(raw_leads, extra_leads)
            seen_names.update(x["business_name"].lower() for x in raw_leads)

            if len(raw_leads) < req.target_count:
                if not elements:
                    update_run_progress(
                        run_id,
                        progress_pct=32,
                        log_line="The main map server is busy. Trying other public sources...",
                    )
                fallback_leads = await _query_nominatim_and_photon(client, run_id, req, geo, cat_label, now)
                if req.skip_chains:
                    fallback_leads = drop_chains(fallback_leads)
                for lead in fallback_leads:
                    k = lead["business_name"].lower()
                    if k in chains or excluded(k, req.exclude_words or ""):
                        continue
                    if k not in seen_names and not is_name_only_match(
                        req.custom_keyword or "", [lead.get("sub_category") or ""]
                    ):
                        seen_names.add(k)
                        raw_leads.append(lead)

        if req.skip_chains:
            raw_leads = drop_chains(raw_leads)
        raw_leads.sort(
            # A website only counts when it may still give us the missing email.
            key=lambda x: (3 if x["email"] else 1 if x["website"] else 0) + (2 if x["phone"] else 0),
            reverse=True,
        )
        raw_leads = listings.drop_removed(raw_leads)
        candidates = raw_leads[: min(req.target_count * (4 if strict else 2), 160)]

        update_run_progress(
            run_id,
            progress_pct=55,
            current_stage="Checking websites for public emails & contacts",
            log_line=f"Collected {len(raw_leads)} unique public businesses. Checking the best {len(candidates)}...",
        )

        if req.freshness_mode != "fast_directory" and candidates:
            deep_subpages = req.freshness_mode == "deep_crawl"
            sem = asyncio.Semaphore(8)
            async with make_safe_client(user_agent=USER_AGENT) as web_client:
                tasks = [_enrich_website(web_client, sem, lead, deep_subpages) for lead in candidates]
                candidates = await asyncio.gather(*tasks)

        update_run_progress(
            run_id,
            progress_pct=84,
            current_stage="Formatting WhatsApp numbers & personalized pitches",
            log_line="Checking phone numbers and writing the messages...",
        )

        final_leads: list[dict[str, Any]] = []
        for lead in candidates:
            finalize_contacts(lead, geo.country_code)
        await check_emails(candidates)
        seen_phones: set[str] = set()
        for lead in listings.drop_removed(candidates):  # again: a website may have given the phone
            # The same phone twice is the same business listed twice.
            number = re.sub(r"\D", "", lead.get("phone") or "")
            if number and number in seen_phones:
                continue
            seen_phones.add(number)
            if req.require_phone_or_email and not (lead.get("phone") or lead.get("email")):
                continue
            if req.require_email and not lead.get("email"):
                continue
            if req.require_whatsapp and not lead.get("whatsapp_number"):
                continue
            if lead.get("website"):
                lead["source"] = f"{lead['source']} + Public Web"
            enriched = score_and_craft_outreach(
                lead,
                pitch_goal=req.pitch_goal,
                sender_name=req.sender_name,
                sender_company=req.sender_company,
            )
            enriched.pop("category_id", None)
            final_leads.append(enriched)
            if len(final_leads) >= req.target_count:
                break

        final_leads.sort(key=lambda x: x["lead_score"], reverse=True)
        insert_leads(final_leads)
        charge_user_credits_for_run(run_id, len(final_leads))

        with_email = sum(1 for x in final_leads if x["email"])
        with_phone = sum(1 for x in final_leads if x["phone"])
        update_run_progress(
            run_id,
            status="completed",
            progress_pct=100,
            current_stage="Ready",
            log_line=f"Completed: {len(final_leads)} leads saved ({with_email} emails, {with_phone} phones).",
            completed_at=utc_now(),
        )
    except Exception:
        log.exception("search %s failed", run_id)
        update_run_progress(
            run_id,
            status="failed",
            progress_pct=100,
            current_stage="Search stopped",
            error_message="Something went wrong on our side, so no credits were used. Please try the search again.",
            log_line="The search stopped early. No credits were used.",
            completed_at=utc_now(),
        )

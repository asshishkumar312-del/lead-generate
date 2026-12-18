from __future__ import annotations

import asyncio
import json
import math
import re
import uuid
from typing import Any
from urllib.parse import parse_qs, urljoin, urlparse

import httpx
from bs4 import BeautifulSoup

from models import CreateRunRequest, GeocodePreviewResponse
from outreach import CATEGORY_CATALOG, score_and_craft_outreach
from storage import charge_user_credits_for_run, get_existing_business_names, insert_leads, update_run_progress, utc_now

USER_AGENT = "VantageLeadStudio/2.0 (+https://localhost; public-directory-research)"

OVERPASS_ENDPOINTS = [
    "https://overpass-api.de/api/interpreter",
    "https://lz4.overpass-api.de/api/interpreter",
    "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
]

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


def normalize_phone_for_whatsapp(raw_phone: str, dial_code: str) -> str:
    if not raw_phone:
        return ""
    first = re.split(r"[;/|]", raw_phone)[0].strip()
    digits = re.sub(r"\D", "", first)
    if len(digits) < 7:
        return ""
    if first.startswith("+"):
        return digits
    if digits.startswith("00") and len(digits) > 9:
        return digits[2:]
    if dial_code:
        if digits.startswith(dial_code) and len(digits) >= len(dial_code) + 8:
            return digits
        if digits.startswith("0") and len(digits) >= 9:
            return dial_code + digits.lstrip("0")
        if len(digits) in (9, 10):
            return dial_code + digits
    return digits


def clean_website_url(raw_url: str) -> str:
    if not raw_url:
        return ""
    url = raw_url.strip().split(";")[0].strip()
    if not url.startswith(("http://", "https://")):
        url = "https://" + url
    return url


async def geocode_location(country: str, city: str, area: str = "") -> GeocodePreviewResponse:
    queries = []
    if area:
        queries.append(f"{area}, {city}, {country}")
    queries.append(f"{city}, {country}")

    async with httpx.AsyncClient(timeout=12.0, headers={"User-Agent": USER_AGENT}) as client:
        for idx, q in enumerate(queries):
            resp = await client.get(
                "https://nominatim.openstreetmap.org/search",
                params={"q": q, "format": "jsonv2", "addressdetails": 1, "limit": 1},
            )
            if resp.status_code == 200 and resp.text.strip().startswith("["):
                data = resp.json()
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

    return GeocodePreviewResponse(
        valid=False,
        display_name="",
        lat=0.0,
        lon=0.0,
        country_code="",
        dial_code="",
        bbox=[],
        message=f"Could not verify '{city}, {country}'. Check spelling or try a nearby major city.",
    )


def _build_overpass_query(
    category_id: str,
    custom_keyword: str,
    lat: float,
    lon: float,
    radius_m: int,
    limit: int,
) -> str:
    cat = next((c for c in CATEGORY_CATALOG if c["id"] == category_id), None)
    clauses: list[str] = []

    if cat and category_id != "custom":
        for flt in cat["osm_filters"]:
            clauses.append(f'  node{flt}(around:{radius_m},{lat},{lon});')
            clauses.append(f'  way{flt}(around:{radius_m},{lat},{lon});')
    else:
        kw = re.sub(r"[^\w\s\-&]", "", custom_keyword or category_id).strip() or "restaurant"
        escaped = kw.replace('"', '\\"')
        clauses.append(f'  node["name"~"{escaped}",i](around:{radius_m},{lat},{lon});')
        clauses.append(f'  way["name"~"{escaped}",i](around:{radius_m},{lat},{lon});')
        clauses.append(f'  node["shop"~"{escaped}",i](around:{radius_m},{lat},{lon});')
        clauses.append(f'  node["amenity"~"{escaped}",i](around:{radius_m},{lat},{lon});')

    if custom_keyword and cat and category_id != "custom":
        kw = re.sub(r"[^\w\s\-&]", "", custom_keyword).strip()
        if kw:
            escaped = kw.replace('"', '\\"')
            clauses.append(f'  node["name"~"{escaped}",i](around:{radius_m},{lat},{lon});')

    body = "\n".join(clauses)
    fetch_cap = max(limit * 3, 75)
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


def _pick_best_email(emails: list[str]) -> str:
    if not emails:
        return ""
    preferred_prefixes = ("hello@", "contact@", "info@", "booking@", "bookings@", "sales@", "team@", "hi@", "reservations@")
    # Personal or named local parts first, then clean general contact emails
    named = [e for e in emails if not e.startswith(preferred_prefixes) and not e.startswith(("support@", "billing@", "legal@"))]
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
    ).replace("_", " ").title()

    return {
        "id": uuid.uuid4().hex[:12],
        "run_id": run_id,
        "category_id": category_id,
        "business_name": name,
        "category": cat_label,
        "sub_category": sub_cat,
        "contact_name": tags.get("operator") or "",
        "phone": phone.split(";")[0].strip() if phone else "",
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
        "instagram": tags.get("contact:instagram", ""),
        "linkedin": tags.get("contact:linkedin", ""),
        "facebook": tags.get("contact:facebook", ""),
        "source": source_name,
        "crawled_at": now,
    }


async def _query_overpass(
    client: httpx.AsyncClient,
    run_id: str,
    overpass_ql: str,
) -> list[dict[str, Any]]:
    for endpoint in OVERPASS_ENDPOINTS:
        try:
            update_run_progress(
                run_id,
                progress_pct=26,
                log_line="Scanning primary local business directory...",
            )
            resp = await client.post(endpoint, data={"data": overpass_ql}, timeout=14.0)
            body = resp.text.strip()
            if resp.status_code == 200 and body.startswith("{"):
                payload = json.loads(body)
                elems = payload.get("elements") or []
                if elems:
                    return elems
        except Exception:
            continue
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
        resp = await client.get(
            "https://nominatim.openstreetmap.org/search",
            params={
                "q": term,
                "format": "jsonv2",
                "addressdetails": 1,
                "extratags": 1,
                "viewbox": viewbox,
                "bounded": 1,
                "limit": 40,
            },
            timeout=14.0,
        )
        if resp.status_code == 200 and resp.text.strip().startswith("["):
            for item in resp.json():
                name = (item.get("name") or "").strip()
                if not name:
                    continue
                extratags = item.get("extratags") or {}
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
        resp = await client.get(
            "https://photon.komoot.io/api/",
            params={"q": term, "lat": geo.lat, "lon": geo.lon, "limit": 35},
            timeout=12.0,
        )
        if resp.status_code == 200 and resp.text.strip().startswith("{"):
            features = (resp.json() or {}).get("features") or []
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
    for term in terms[:3]:
        tasks.append(_query_nominatim_term(client, term, viewbox, req, cat_label, now, run_id))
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
            resp = await client.get(url, follow_redirects=True, timeout=7.0)
            ctype = resp.headers.get("content-type", "").lower()
            if resp.status_code >= 400 or "text/html" not in ctype:
                return lead

            final_url = str(resp.url)
            lead["website"] = final_url
            parsed = _parse_page_contacts(resp.text, final_url)

            all_emails = list(parsed["emails"])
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
            }

            if deep_subpages and (not lead["email"] or not lead["contact_name"] or not lead["whatsapp_number"]):
                sub_urls = list(parsed["contact_links"])
                if not sub_urls:
                    sub_urls = [urljoin(final_url, "/contact"), urljoin(final_url, "/about")]
                for sub_url in sub_urls[:3]:
                    try:
                        sub_resp = await client.get(sub_url, follow_redirects=True, timeout=5.5)
                        if sub_resp.status_code < 400 and "text/html" in sub_resp.headers.get("content-type", "").lower():
                            sub_parsed = _parse_page_contacts(sub_resp.text, str(sub_resp.url))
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
    async with httpx.AsyncClient(headers={"User-Agent": USER_AGENT}, verify=False) as web_client:
        updated = await _enrich_website(web_client, sem, {**lead}, deep_subpages=True)
    return score_and_craft_outreach(
        updated,
        pitch_goal=pitch_goal,
        sender_name=sender_name,
        sender_company=sender_company,
    )


async def execute_crawl_run(run_id: str, req: CreateRunRequest) -> None:
    try:
        update_run_progress(
            run_id,
            status="running",
            progress_pct=8,
            current_stage="Verifying location coordinates",
            log_line=f"Verifying {req.area + ', ' if req.area else ''}{req.city}, {req.country}...",
        )

        geo = await geocode_location(req.country, req.city, req.area or "")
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

        overpass_ql = _build_overpass_query(
            req.category,
            req.custom_keyword or "",
            geo.lat,
            geo.lon,
            req.radius_km * 1000,
            req.target_count,
        )

        seen_names: set[str] = get_existing_business_names() if req.deduplicate_across_runs else set()
        raw_leads: list[dict[str, Any]] = []

        async with httpx.AsyncClient(headers={"User-Agent": USER_AGENT}) as client:
            elements = await _query_overpass(client, run_id, overpass_ql)
            for el in elements:
                tags = el.get("tags") or {}
                name = (tags.get("name") or "").strip()
                if not name or name.lower() in seen_names:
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

            if len(raw_leads) < req.target_count:
                if not elements:
                    update_run_progress(
                        run_id,
                        progress_pct=32,
                        log_line="Primary directory busy — switching automatically to secondary business sources...",
                    )
                fallback_leads = await _query_nominatim_and_photon(client, run_id, req, geo, cat_label, now)
                for lead in fallback_leads:
                    k = lead["business_name"].lower()
                    if k not in seen_names:
                        seen_names.add(k)
                        raw_leads.append(lead)

        raw_leads.sort(
            key=lambda x: (1 if x["email"] else 0) * 3 + (1 if x["phone"] else 0) * 2 + (1 if x["website"] else 0),
            reverse=True,
        )
        candidates = raw_leads[: max(req.target_count * 2, req.target_count)]

        update_run_progress(
            run_id,
            progress_pct=55,
            current_stage="Checking websites for public emails & contacts",
            log_line=f"Collected {len(raw_leads)} unique public businesses. Inspecting top {len(candidates)} candidates...",
        )

        if req.freshness_mode != "fast_directory" and candidates:
            deep_subpages = req.freshness_mode == "deep_crawl"
            sem = asyncio.Semaphore(8)
            async with httpx.AsyncClient(
                headers={"User-Agent": USER_AGENT},
                verify=False,
            ) as web_client:
                tasks = [_enrich_website(web_client, sem, lead, deep_subpages) for lead in candidates]
                candidates = await asyncio.gather(*tasks)

        update_run_progress(
            run_id,
            progress_pct=84,
            current_stage="Formatting WhatsApp numbers & personalized pitches",
            log_line="Scoring leads, formatting WhatsApp contacts, and generating tailored outreach scripts...",
        )

        final_leads: list[dict[str, Any]] = []
        for lead in candidates:
            if not lead.get("whatsapp_number"):
                lead["whatsapp_number"] = normalize_phone_for_whatsapp(lead.get("phone", ""), geo.dial_code)
            if req.require_phone_or_email and not (lead.get("phone") or lead.get("email")):
                continue
            if lead.get("website") or lead.get("email"):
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
    except Exception as exc:
        update_run_progress(
            run_id,
            status="failed",
            progress_pct=100,
            current_stage="Unexpected error",
            error_message=str(exc),
            log_line=f"Error: {exc}",
            completed_at=utc_now(),
        )

"""Public business listings from Overture Maps, used next to the live map search.

The free map is thin in many places, India above all. listings_store.py keeps the
listings of every area that was searched; this module finds one business type in
them and merges the result with the other sources. Without them every function
returns nothing and searches work as before.

LISTINGS_DIR/removed.txt holds businesses that asked to be left out, one phone,
email or website per line. It applies to every source.
"""

from __future__ import annotations

import math
import re
from collections import Counter
from contextlib import closing
from typing import Any

import listings_store as store
import places

SOURCE = "Overture Maps listings"
MAX_ROWS = 1500

# Our business types -> the kinds Overture uses. Types that are not here are
# looked up by the words of the kind and of the business name.
KINDS: dict[str, str] = {
    # The main types
    "restaurants": "restaurant fast_food_restaurant indian_restaurant pizza_restaurant chinese_restaurant vegetarian_restaurant "
    "asian_restaurant italian_restaurant burger_restaurant chicken_restaurant seafood_restaurant bar_and_grill_restaurant "
    "barbecue_restaurant south_indian_restaurant buffet_restaurant sandwich_shop diner theme_restaurant mexican_restaurant "
    "asian_fusion_restaurant american_restaurant thai_restaurant japanese_restaurant korean_restaurant vegan_restaurant "
    "middle_eastern_restaurant lebanese_restaurant breakfast_and_brunch_restaurant gastropub",
    "cafes": "cafe coffee_shop bakery patisserie_cake_shop tea_room dessert_shop ice_cream_shop cupcake_shop donut_shop "
    "smoothie_juice_bar bubble_tea_shop cafeteria",
    "dental_medical": "dental_clinic general_dentistry cosmetic_dentistry pediatric_dentistry orthodontics endodontics "
    "doctors_office dermatology pediatric_clinic orthopedics obstetrics_and_gynecology optometry physical_therapy cardiology "
    "fertility_clinic family_practice homeopathy urology neurology gastroenterology ear_nose_and_throat ophthalmology "
    "outpatient_care_facility plastic_and_reconstructive_surgery vision_or_eye_care_clinic",
    "salons_spas": "beauty_salon hair_salon barber spa nail_salon day_spa hair_stylist massage_therapy medical_spa makeup_artist "
    "skin_care_and_makeup laser_hair_removal health_spa",
    "hotels": "hotel resort guest_house hostel bed_and_breakfast lodge service_apartment holiday_rental_home",
    "fitness": "gym yoga_studio fitness_trainer martial_arts_club pilates_studio sport_or_fitness_facility boxing_class "
    "gymnastics_center",
    "real_estate": "real_estate_agent real_estate_service commercial_real_estate property_management",
    "auto_repair": "automotive_repair automotive_service auto_detailing car_wash tire_shop tire_dealer_and_repair auto_body_shop "
    "auto_customization auto_glass_service engine_repair_service",
    "law_accounting": "attorney_or_law_firm legal_service accountant tax_service criminal_defense_law divorce_and_family_law "
    "immigration_law ip_and_internet_law",
    "retail_boutiques": "clothing_store womens_clothing_store mens_clothing_store fashion_boutique designer_clothing "
    "childrens_clothing_store bridal_shop jewelry_store gift_shop flowers_and_gifts_store florist furniture_store "
    "electronics_store shoe_store fashion_accessories_store traditional_clothing",
    "education": "tutoring_service test_preparation preschool private_school school language_school music_school art_school "
    "specialty_school vocational_and_technical_school computer_coaching high_school elementary_school driving_school",
    "events": "event_venue party_and_event_planning wedding_planning auditorium performing_arts_venue",
    # Typed or picked from the list
    "plumber": "plumbing",
    "electrician": "electrician",
    "carpenter": "carpenter",
    "painter": "painting",
    "photographer": "event_photography_service session_photography_service videographer",
    "tailor": "sewing_and_alterations",
    "caterer": "caterer",
    "roofer": "roofing waterproofing",
    "dentist": "dental_clinic general_dentistry cosmetic_dentistry pediatric_dentistry orthodontics endodontics "
    "oral_and_maxillofacial_surgery",
    "doctor": "doctors_office family_practice pediatric_clinic dermatology cardiology orthopedics obstetrics_and_gynecology "
    "ear_nose_and_throat urology neurology gastroenterology endocrinology pulmonology",
    "vet": "veterinarian",
    "veterinarian": "veterinarian",
    "pet shop": "pet_store aquatic_pet_store",
    "pet groomer": "pet_groomer",
    "pharmacy": "pharmacy drugstore",
    "medical store": "pharmacy drugstore",
    "chemist": "pharmacy drugstore",
    "supermarket": "grocery_store warehouse_club_store convenience_store",
    "grocery": "grocery_store indian_grocery_store organic_grocery_store convenience_store",
    "jeweler": "jewelry_store",
    "jeweller": "jewelry_store",
    "furniture store": "furniture_store",
    "florist": "florist flowers_and_gifts_store",
    "travel agency": "travel_agent travel_service tour_operator travel_company",
    "travel agent": "travel_agent travel_service tour_operator travel_company",
    "insurance agent": "insurance_agency life_insurance auto_insurance",
    "lawyer": "attorney_or_law_firm legal_service criminal_defense_law divorce_and_family_law immigration_law",
    "accountant": "accountant tax_service",
    "architect": "architect architectural_designer",
    "coworking": "coworking_space",
    "coworking space": "coworking_space",
    "mobile shop": "mobile_phone_store mobile_phone_repair",
    "hardware store": "hardware_store building_supply_store",
    "laundry": "laundromat laundry_service dry_cleaning",
    "dry cleaner": "dry_cleaning",
    "kindergarten": "preschool day_care_preschool",
    "daycare": "day_care_preschool child_care_and_day_care preschool",
    "barber": "barber",
    "hair salon": "hair_salon hair_stylist barber",
    "beauty salon": "beauty_salon skin_care_and_makeup",
    "nail salon": "nail_salon",
    "tattoo studio": "tattoo_and_piercing",
    "massage center": "massage_therapy spa day_spa",
    "optician": "eyewear_store optometry sunglasses_store",
    "physiotherapist": "physical_therapy",
    "hospital": "hospital",
    "clinic": "doctors_office outpatient_care_facility public_health_clinic family_practice",
    "diagnostic lab": "laboratory_testing diagnostic_imaging b2b_clinical_lab radiology",
    "psychologist": "psychology counseling psychiatry",
    "bakery": "bakery patisserie_cake_shop cupcake_shop",
    "butcher": "butcher_shop",
    "bar": "bar pub cocktail_bar lounge sports_bar beer_bar gastropub",
    "coffee shop": "coffee_shop cafe",
    "guest house": "guest_house bed_and_breakfast",
    "hostel": "hostel",
    "yoga studio": "yoga_studio",
    "dance school": "dance_studio",
    "driving school": "driving_school",
    "language school": "language_school",
    "music school": "music_school",
    "school": "school private_school high_school elementary_school middle_school",
    "car dealer": "auto_dealer used_auto_dealer",
    "car repair": "automotive_repair automotive_service auto_body_shop",
    "car wash": "car_wash auto_detailing",
    "car rental": "car_rental_service",
    "tyre shop": "tire_shop tire_dealer_and_repair",
    "motorcycle shop": "motorcycle_dealer",
    "bike shop": "bike_store",
    "computer shop": "computer_store",
    "electronics store": "electronics_store",
    "clothing store": "clothing_store womens_clothing_store mens_clothing_store fashion_boutique childrens_clothing_store "
    "traditional_clothing designer_clothing",
    "shoe store": "shoe_store",
    "book shop": "bookstore",
    "gift shop": "gift_shop flowers_and_gifts_store",
    "toy store": "toy_store",
    "liquor store": "liquor_store",
    "garden center": "nursery_and_gardening_store",
    "print shop": "printing_service t_shirt_printing_service",
    "storage company": "storage_facility",
    "it company": "information_technology_company software_development it_service_and_computer_repair web_designer",
    "advertising agency": "advertising_agency marketing_agency internet_marketing_service social_media_agency",
    "recruitment agency": "employment_agency",
    "moving company": "mover",
    "financial advisor": "financial_advising investing",
    "tax advisor": "tax_service accountant",
    "real estate agent": "real_estate_agent real_estate_service commercial_real_estate",
    "wedding venue": "event_venue",
    "hvac company": "hvac_service",
    "gardener": "landscaping",
    "cleaning company": "cleaning_service home_cleaning",
    "builder": "building_contractor building_or_construction_service contractor home_developer",
    "glazier": "windows_installation glass_and_mirror_sales_service",
    "metal worker": "metal_fabricator steel_fabricator iron_fabricator",
    "fast food restaurant": "fast_food_restaurant burger_restaurant sandwich_shop",
    "gas station": "gas_station fueling_station",
    "campsite": "campground",
    "museum": "museum",
    "auto parts store": "auto_parts_store battery_store car_stereo_store",
    "college": "college_university",
    "ice cream shop": "ice_cream_shop",
    "greengrocer": "produce_store farmers_market",
    "theater": "theatre_venue performing_arts_venue",
    "stationery store": "cards_and_stationery_store office_supply_store business_office_supplies_and_stationery",
    "sports shop": "sporting_goods_store sportswear_store",
    "sweet shop": "candy_store dessert_shop",
    "cosmetics store": "cosmetics_and_fragrance_store beauty_supply_store",
    "building materials supplier": "building_supply_store cement_supplier",
    "nursing home": "retirement_home",
    "cinema": "movie_theater",
    "interior decoration shop": "interior_design home_decor_store",
    "resort": "resort",
    "alternative medicine clinic": "naturopathic_medicine homeopathy ayurveda acupuncture complementary_and_alternative_medicine",
    "seafood shop": "fishmonger",
    "nightclub": "dance_club",
    "art gallery": "art_gallery",
    "wholesaler": "wholesaler wholesale_grocer computer_wholesaler",
    "paint store": "paint_store",
    "pawnbroker": "gold_buyer",
    "electronics repair shop": "electronics_repair_shop mobile_phone_repair appliance_repair_service",
    "medical supply store": "medical_supply_store",
    "kitchen showroom": "kitchen_supply_store kitchen_and_bath_store",
    "metal fabricator": "metal_fabricator steel_fabricator iron_fabricator",
    "agricultural supplier": "agricultural_service farm_equipment_and_supply",
    "antique shop": "antique_store",
    "outdoor shop": "outdoor_store",
    "fabric store": "fabric_store",
    "motorcycle repair shop": "motorcycle_repair",
    "home appliance store": "appliance_store",
    "hearing aid shop": "hearing_aid_store audiology",
    "electrical shop": "electrical_supply_store",
    "logistics company": "freight_and_cargo_service freight_forwarding_agency motor_freight_trucking",
    "brewery": "brewery",
    "bag shop": "luggage_store",
    "musical instrument store": "musical_instrument_store",
    "property manager": "property_management",
    "chocolate shop": "chocolatier",
    "consultant": "business_consulting b2b_marketing_consultant",
    "carpet shop": "carpet_store",
    "security company": "security_service home_security security_systems",
    "courier service": "courier_and_delivery_service shipping_center",
    "nutrition store": "vitamin_and_supplement_store health_food_store",
    "bathroom showroom": "kitchen_and_bath_store",
    "watch shop": "watch_store",
    "engineer": "engineering_service structural_engineer",
    "video game store": "video_game_store",
    "rehabilitation center": "alcohol_and_drug_treatment_center",
    "pet boarding center": "pet_boarding",
    "training center": "vocational_and_technical_school computer_coaching",
    "lighting store": "lighting_store",
    "tile shop": "tile_store granite_supplier",
    "speech therapist": "speech_therapy",
    "sign maker": "sign_making",
    "graphic designer": "graphic_designer",
    "surveyor": "land_surveying",
    "glass shop": "glass_and_mirror_sales_service",
}
# How these trades write themselves in a business name.
NAME_WORDS = {
    "plumber": ("plumb",),
    "electrician": ("electrician", "electrical work", "electrical service"),
    "carpenter": ("carpent", "wood work"),
    "painter": ("painter", "painting contractor", "painting service"),
    "tailor": ("tailor",),
    "roofer": ("roofing", "waterproofing"),
    "locksmith": ("locksmith", "key maker"),
    "curtain shop": ("curtain",),
    "perfume shop": ("perfume", "attar"),
    "baby store": ("baby shop", "baby store"),
    "funeral home": ("funeral",),
    "notary": ("notary",),
    "upholsterer": ("upholster", "sofa repair"),
}
# A name alone must not bring these in: "Plumber Wali Gali Temple", "Tailor Cafe".
_NOT_BY_NAME = re.compile(
    r"restaurant|cafe|food|hotel|resort|lodg|hostel|worship|school|college|education|park$|atm|bank|station|museum|historic|"
    r"government|community|religious|bar$|pub$|media|news"
)


def _distance_km(a: float, b: float, c: float, d: float) -> float:
    x = math.radians(d - b) * math.cos(math.radians((a + c) / 2))
    return 6371 * math.hypot(x, math.radians(c - a))


def _kinds_for(here: list[str], trade: str) -> list[str]:
    """The kinds to look for, out of the ones that exist in this area."""
    if trade in KINDS:
        return KINDS[trade].split()
    words = trade.split()
    if len(trade) < 4 or not words:
        return []
    # "tutor" finds tutoring_service; every word has to start a word of the kind.
    return [k for k in here if all(any(p.startswith(w) for p in k.split("_")) for w in words)]


def find(trade: str, lat: float, lon: float, radius_km: float, country: str = "") -> list[dict[str, Any]]:
    """Listings of one business type in a circle: easy to reach first, chains last."""
    trade = (trade or "").strip().lower()
    conn = store.connect()
    if not conn:
        return []
    tiles = store.tiles_around(lat, lon, radius_km)
    here = f"tile IN ({','.join('?' * len(tiles))})"
    order = "ORDER BY brand, (email != '') DESC, (phone != '') DESC, conf DESC, id"
    found: dict[int, dict[str, Any]] = {}

    def add(rows: Any, by_name: bool = False) -> None:
        for r in rows:
            if by_name and _NOT_BY_NAME.search(r["kind"]):
                continue
            if country and r["country"] and r["country"] != country.upper():
                continue
            if _distance_km(lat, lon, r["lat"], r["lon"]) <= radius_km:
                found.setdefault(r["id"], dict(r))

    with closing(conn):
        all_kinds = [k for (k,) in conn.execute(f"SELECT DISTINCT kind FROM listings WHERE {here}", tiles)]
        kinds = _kinds_for(all_kinds, trade)
        if kinds:
            marks = ",".join("?" * len(kinds))
            sql = f"SELECT * FROM listings WHERE {here} AND kind IN ({marks}) {order} LIMIT ?"
            add(conn.execute(sql, [*tiles, *kinds, MAX_ROWS]))
        if len(found) < 100 and len(trade) >= 4:
            words = NAME_WORDS.get(trade, (trade,))
            likes = " OR ".join("(' ' || name) LIKE ?" for _ in words)
            args = [f"% {w.replace('%', '').replace('_', ' ')}%" for w in words]
            add(conn.execute(f"SELECT * FROM listings WHERE {here} AND ({likes}) {order} LIMIT ?", [*tiles, *args, 400]), True)

    out = list(found.values())
    sites = Counter(h for h in (store.host(x["website"]) for x in out) if h)
    phones = Counter(d for d in (_digits(x["phone"]) for x in out) if d)
    for x in out:
        x["chain"] = bool(x["brand"]) or sites[store.host(x["website"])] >= 4 or phones[_digits(x["phone"])] >= 4
    return sorted(out, key=lambda x: x["chain"])


def merge(leads: list[dict[str, Any]], extra: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Adds the extra leads. One that is already there only fills its empty fields."""
    by_phone = {_digits(x.get("phone")): x for x in leads if _digits(x.get("phone"))}
    by_name: dict[str, list[dict[str, Any]]] = {}
    for x in leads:
        by_name.setdefault(places.normalize(x["business_name"]), []).append(x)
    out = list(leads)
    for new in extra:
        phone, name = _digits(new.get("phone")), places.normalize(new["business_name"])
        same = by_phone.get(phone) if phone else None
        if same is None:
            same = next((x for x in by_name.get(name, []) if _close(x, new)), None)
        if same is None:
            out.append(new)
            by_name.setdefault(name, []).append(new)
            if phone:
                by_phone[phone] = new
            continue
        for field in ("phone", "email", "website", "facebook", "instagram", "lat", "lon"):
            if not same.get(field) and new.get(field):
                same[field] = new[field]
    return out


def _digits(phone: Any) -> str:
    """The last ten digits: "098 1000 0000" and "+91 98100 00000" are one number."""
    d = re.sub(r"\D", "", str(phone or ""))
    return d[-10:] if len(d) >= 7 else ""


def _close(a: dict[str, Any], b: dict[str, Any]) -> bool:
    if None in (a.get("lat"), a.get("lon"), b.get("lat"), b.get("lon")):
        return True
    return _distance_km(a["lat"], a["lon"], b["lat"], b["lon"]) < 0.5


def drop_removed(leads: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Without the businesses that asked us not to show them."""
    try:
        lines = (store.LISTINGS_DIR / "removed.txt").read_text(encoding="utf-8").splitlines()
    except FileNotFoundError:
        return leads
    phones, emails, sites = set(), set(), set()
    for line in (x.split("#")[0].strip().lower() for x in lines):
        if "@" in line:
            emails.add(line)
        elif re.search(r"[a-z]", line):
            sites.add(store.host(line if "//" in line else f"https://{line}"))
        elif _digits(line):
            phones.add(_digits(line))
    return [
        x
        for x in leads
        if _digits(x.get("phone")) not in phones
        and _digits(x.get("whatsapp_number")) not in phones
        and (x.get("email") or "").lower() not in emails
        and store.host(x.get("website")) not in sites
    ]

"""The free sample file. Every business here is made up: 555-01xx phone
numbers and example.com addresses can never reach a real person."""
from __future__ import annotations

from typing import Any

from outreach import score_and_craft_outreach

_PITCH = "Direct table reservations and zero-commission online ordering"
_SENDER = ("Alex Morgan", "Northline Digital")

# name, type, owner, mobile?, email, site, address, hours, instagram, website audit
_ROWS: list[tuple[Any, ...]] = [
    ("Juniper Table", "Modern American", "Dana Whitfield", True, "hello@juniper-table.example.com", True,
     "1204 Sample Street, South Congress, Austin, 78704", "Mo-Su 11:00-22:00", "junipertable.sample", {"https": True, "has_viewport": True, "has_booking_or_order": False, "has_title": True, "has_description": False, "has_h1": True, "has_marketing_pixel": False, "load_ms": 900}),
    ("Copper Kettle Kitchen", "Southern", "", True, "info@copperkettle.example.com", True,
     "88 Example Avenue, Downtown, Austin, 78701", "Tu-Su 08:00-21:00", "", {"https": False, "has_viewport": False, "has_booking_or_order": False, "copyright_year": 2019, "has_title": True, "has_description": False, "has_h1": False, "has_marketing_pixel": False, "load_ms": 4300}),
    ("Maple & Rye Diner", "Diner", "", True, "", False,
     "415 Placeholder Road, Zilker, Austin, 78704", "Mo-Fr 07:00-15:00", "", {}),
    ("Little Lantern Noodles", "Asian", "Priya Raman", True, "orders@littlelantern.example.com", True,
     "2310 Demo Lane, East Austin, Austin, 78702", "Mo-Su 12:00-23:00", "littlelantern.sample", {"https": True, "has_viewport": True, "has_booking_or_order": True, "has_marketing_pixel": True, "has_title": True, "has_description": True, "has_h1": True, "load_ms": 700}),
    ("Saltbush Grill", "Barbecue", "", False, "team@saltbush.example.com", True,
     "77 Specimen Boulevard, Mueller, Austin, 78723", "We-Su 11:00-20:00", "", {"https": True, "has_viewport": False, "has_booking_or_order": False, "has_title": True, "has_description": True, "load_ms": 1800}),
    ("Casa Violeta", "Mexican", "", True, "", False,
     "960 Sample Street, South Congress, Austin, 78704", "Mo-Su 10:00-22:00", "", {}),
    ("The Blue Fig", "Mediterranean", "Sam Okafor", True, "sam@thebluefig.example.com", True,
     "1512 Example Avenue, Hyde Park, Austin, 78751", "Tu-Sa 17:00-23:00", "thebluefig.sample", {"https": True, "has_viewport": True, "has_booking_or_order": False}),
    ("Harbor Street Pizza", "Pizza", "", False, "", False,
     "301 Demo Lane, Downtown, Austin, 78701", "Mo-Su 11:00-23:30", "", {}),
]


def sample_run() -> dict[str, Any]:
    leads = []
    for i, (name, kind, owner, mobile, email, site, address, hours, insta, audit) in enumerate(_ROWS, start=1):
        slug = "".join(c for c in name.lower().replace(" ", "-") if c.isalnum() or c == "-").replace("--", "-")
        lead: dict[str, Any] = {
            "business_name": name,
            "category": "Restaurants & Dining",
            "sub_category": kind,
            "contact_name": owner,
            "phone": f"+1 512-555-01{i:02d}",
            "whatsapp_number": f"151255501{i:02d}" if mobile else "",
            "email": email,
            "website": f"https://{slug}.example.com" if site else "",
            "address": f"{address}, United States",
            "area": address.split(", ")[1],
            "city": "Austin",
            "country": "United States",
            "opening_hours": hours,
            "instagram": f"https://www.instagram.com/{insta}" if insta else "",
            "status": "new",
            "notes": "Sample row: made-up business",
            "category_id": "restaurants",
            "_site_audit": dict(audit),
        }
        leads.append(
            score_and_craft_outreach(lead, pitch_goal=_PITCH, sender_name=_SENDER[0], sender_company=_SENDER[1])
        )
    leads.sort(key=lambda x: x["lead_score"], reverse=True)
    return {
        "id": "sample",
        "category": "Restaurants & Dining",
        "city": "Austin",
        "country": "United States",
        "resolved_location": "Austin, United States (sample data, not real businesses)",
        "radius_km": 5,
        "pitch_goal": _PITCH,
        "sender_name": _SENDER[0],
        "sender_company": _SENDER[1],
        "leads": leads,
    }

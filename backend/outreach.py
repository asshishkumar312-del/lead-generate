from __future__ import annotations

from typing import Any

from analysis import audit_of, find_problems, score_parts, total_score


CATEGORY_CATALOG = [
    {
        "id": "restaurants",
        "label": "Restaurants & Dining",
        "description": "Independent restaurants, bistros, brasseries, and multi-table dining venues.",
        "default_pitch": "Direct table reservation & zero-commission online ordering system",
        "osm_filters": ['["amenity"~"^(restaurant|fast_food)$"]'],
    },
    {
        "id": "cafes",
        "label": "Cafes & Bakeries",
        "description": "Specialty coffee shops, artisan bakeries, patisseries, and tea houses.",
        "default_pitch": "Loyalty punch-card & morning pre-order mobile flow",
        "osm_filters": ['["amenity"~"^(cafe|ice_cream)$"]', '["shop"~"^(bakery|coffee|pastry)$"]'],
    },
    {
        "id": "dental_medical",
        "label": "Dental & Medical Clinics",
        "description": "Dental practices, physiotherapy studios, opticians, and private clinics.",
        "default_pitch": "Automated patient recall & online appointment booking workflow",
        "osm_filters": ['["amenity"~"^(dentist|clinic|doctors)$"]', '["healthcare"]'],
    },
    {
        "id": "salons_spas",
        "label": "Salons, Barbers & Spas",
        "description": "Hair salons, barbershops, beauty studios, and wellness spas.",
        "default_pitch": "No-show reduction reminders & Instagram-to-booking funnel",
        "osm_filters": ['["shop"~"^(hairdresser|beauty|massage)$"]', '["amenity"="spa"]'],
    },
    {
        "id": "hotels",
        "label": "Hotels & Boutique Stays",
        "description": "Independent hotels, guesthouses, hostels, and boutique properties.",
        "default_pitch": "Direct-booking engine to cut OTA commission fees by 15-20%",
        "osm_filters": ['["tourism"~"^(hotel|guest_house|hostel|motel)$"]'],
    },
    {
        "id": "fitness",
        "label": "Gyms & Fitness Studios",
        "description": "Boutique fitness studios, yoga/pilates spaces, martial arts, and gyms.",
        "default_pitch": "Trial-pass conversion funnel & member retention automation",
        "osm_filters": ['["leisure"~"^(fitness_centre|sports_centre|yoga)$"]'],
    },
    {
        "id": "real_estate",
        "label": "Real Estate Agencies",
        "description": "Property brokerages, commercial agencies, and local letting offices.",
        "default_pitch": "Instant lead qualification & property tour scheduling portal",
        "osm_filters": ['["office"="estate_agent"]'],
    },
    {
        "id": "auto_repair",
        "label": "Auto Repair & Detailing",
        "description": "Independent garages, detailing workshops, tire centers, and car washes.",
        "default_pitch": "Service estimate intake & SMS pickup notification system",
        "osm_filters": ['["shop"~"^(car_repair|tyres|car)$"]', '["amenity"="car_wash"]'],
    },
    {
        "id": "law_accounting",
        "label": "Law & Accounting Firms",
        "description": "Solicitors, tax advisors, CPAs, and boutique consulting practices.",
        "default_pitch": "Client intake qualification & paid discovery call scheduler",
        "osm_filters": ['["office"~"^(lawyer|accountant|tax_advisor|consulting)$"]'],
    },
    {
        "id": "retail_boutiques",
        "label": "Retail & Local Boutiques",
        "description": "Clothing stores, florists, jewelers, electronics, and specialty shops.",
        "default_pitch": "Local inventory showcase & WhatsApp catalog checkout",
        "osm_filters": ['["shop"~"^(clothes|florist|jewelry|electronics|furniture|gift)$"]'],
    },
    {
        "id": "education",
        "label": "Schools & Coaching Centers",
        "description": "Music schools, language academies, tutoring studios, and training centers.",
        "default_pitch": "Automated student inquiry follow-up & trial class booking",
        "osm_filters": ['["amenity"~"^(school|music_school|language_school|training)$"]'],
    },
    {
        "id": "events",
        "label": "Event Venues & Studios",
        "description": "Wedding venues, photo studios, catering kitchens, and event planners.",
        "default_pitch": "Instant date availability inquiry & deposit booking funnel",
        "osm_filters": ['["amenity"~"^(events_venue|conference_centre|studio)$"]'],
    },
]


def _greeting(lead: dict[str, Any]) -> str:
    contact = (lead.get("contact_name") or "").split()
    return contact[0] if contact else f"{lead['business_name']} team"


def _opener(lead: dict[str, Any]) -> str:
    """One true thing about the business, as a sentence without a full stop."""
    for problem in find_problems(lead):
        if problem["opener"]:
            return problem["opener"]
    where = lead.get("area") or lead.get("city") or "your area"
    return f"I came across {lead['business_name']} while looking at businesses in {where}"


def _offer(pitch_goal: str) -> str:
    """'We can help with ...' reads naturally with the offer as it was typed."""
    return pitch_goal.strip().rstrip(".")


def _from(sender_name: str, sender_company: str) -> str:
    return f"{sender_name} from {sender_company}"


def write_messages(
    lead: dict[str, Any], *, tone: str, pitch_goal: str, sender_name: str, sender_company: str
) -> dict[str, str]:
    """First email and WhatsApp message. They only say what the search found: never
    past clients, results or work the sender has not done."""
    business, hello = lead["business_name"], _greeting(lead)
    opener, offer = _opener(lead), _offer(pitch_goal)
    where = lead.get("area") or lead.get("city") or ""
    sign = f"{sender_name}\n{sender_company}"

    if tone == "ultra_short":
        return {
            "personalized_email_subject": f"Question for {business}",
            "personalized_email_body": (
                f"Hi {hello},\n\n{opener}.\n\nWhat we offer: {offer}. Is it something you are looking at?\n\n{sign}"
            ),
            "personalized_whatsapp": (
                f"Hi {hello}, {_from(sender_name, sender_company)} here. {opener}. What we offer: {offer}. Interested?"
            ),
        }
    if tone == "casual":
        return {
            "personalized_email_subject": f"Saw {business}{f' in {where}' if where else ''}",
            "personalized_email_body": (
                f"Hey {hello},\n\n{opener}.\n\n"
                f"I'm {_from(sender_name, sender_company)}. What we do: {offer}.\n\n"
                f"Want me to send a couple of ideas for {business}? No problem if not.\n\nCheers,\n{sign}"
            ),
            "personalized_whatsapp": (
                f"Hey {hello}! {_from(sender_name, sender_company)} here. {opener}. "
                f"What we do: {offer}. Want me to send a couple of ideas?"
            ),
        }
    return {
        "personalized_email_subject": f"Idea for {business}",
        "personalized_email_body": (
            f"Hi {hello},\n\n{opener}.\n\n"
            f"I'm {_from(sender_name, sender_company)}. What we offer: {offer}.\n\n"
            f"If it is useful, I can send a short note with what I would change for {business} and what it would cost. "
            f"Shall I?\n\nBest regards,\n{sign}"
        ),
        "personalized_whatsapp": (
            f"Hi {hello}, {_from(sender_name, sender_company)} here. {opener}. "
            f"What we offer: {offer}. Can I send you a short note about it?"
        ),
    }


def regenerate_outreach_for_tone(
    lead: dict[str, Any], *, tone: str, pitch_goal: str, sender_name: str, sender_company: str
) -> dict[str, str]:
    return write_messages(
        lead, tone=tone, pitch_goal=pitch_goal, sender_name=sender_name, sender_company=sender_company
    )


def generate_followup_sequence(
    lead: dict[str, Any], *, pitch_goal: str, sender_name: str, sender_company: str
) -> list[dict[str, str]]:
    """Day 1, day 3 and day 7, for both WhatsApp and email."""
    business, hello, offer = lead["business_name"], _greeting(lead), _offer(pitch_goal)
    sign = f"{sender_name}\n{sender_company}"
    return [
        {
            "step": "Day 1",
            "goal": "First message",
            "email_subject": lead.get("personalized_email_subject") or f"Idea for {business}",
            "email_body": lead.get("personalized_email_body") or "",
            "whatsapp": lead.get("personalized_whatsapp") or "",
        },
        {
            "step": "Day 3",
            "goal": "Friendly reminder",
            "email_subject": f"Re: Idea for {business}",
            "email_body": (
                f"Hi {hello},\n\nI know weeks get busy, so here is my note again in case it got lost.\n\n"
                f"We can help {business} with this: {offer}. I can send the details in writing, or call at a time that suits you. "
                f"Which is easier?\n\nBest regards,\n{sign}"
            ),
            "whatsapp": (
                f"Hi {hello}, {_from(sender_name, sender_company)} again. Did you get a chance to see my message about {offer}? "
                f"I can send the details here or call you. Which is easier?"
            ),
        },
        {
            "step": "Day 7",
            "goal": "Last message",
            "email_subject": f"Last note for {business}",
            "email_body": (
                f"Hi {hello},\n\nThis is my last note, so I don't fill your inbox. "
                f"If this is not the right time for {offer}, that is completely fine.\n\n"
                f"If it comes up later, just reply to this email.\n\nBest regards,\n{sign}"
            ),
            "whatsapp": (
                f"Hi {hello}, this is my last message about {offer}. If it is not the right time, no problem at all. "
                f"You can reply here whenever it suits you. Thank you!"
            ),
        },
    ]


def score_and_craft_outreach(
    lead: dict[str, Any], *, pitch_goal: str, sender_name: str, sender_company: str
) -> dict[str, Any]:
    """Score, plain-language findings, the best way to get in touch, and the first messages."""
    audit = lead.pop("_site_audit", None) or audit_of(lead)
    lead["site_audit"] = audit or None
    problems = find_problems(lead, audit)
    has_wa, has_email, has_phone = (bool(lead.get(k)) for k in ("whatsapp_number", "email", "phone"))

    signals = [p["title"] for p in problems]
    if audit.get("has_booking_or_order"):
        signals.append("Takes bookings or orders online")
    if audit.get("has_marketing_pixel"):
        signals.append("Measures its website visitors")
    if audit.get("platform"):
        signals.append(f"Website built on {audit['platform']}")

    if has_wa and (
        audit.get("wa_on_site")
        or not has_email
        or lead.get("category_id") in {"restaurants", "cafes", "salons_spas", "auto_repair", "retail_boutiques"}
    ):
        channel = "whatsapp"
    else:
        channel = "email"

    who = f"Ask for {lead['contact_name']}." if lead.get("contact_name") else "Ask for the owner or manager."
    first = next((p for p in problems if p["opener"]), None)
    about = (
        f"Start with what we found: {first['title'][0].lower()}{first['title'][1:]}."
        if first
        else "Their basics look fine, so ask what they want to improve next."
    )
    if channel == "whatsapp":
        how = "Send a short WhatsApp message and follow up in 3 days."
    elif has_email:
        how = "Send a short email and follow up in 3 days."
    elif has_phone:
        how = "This looks like a landline, so call outside their busy hours."
    else:
        how = "No phone or email is public, so visit or message them on social media."

    lead["lead_score"] = total_score(score_parts(lead, audit))
    lead["signals"] = signals
    lead["approach_strategy"] = f"{who} {about} {how}"
    lead["recommended_channel"] = channel
    lead.update(
        write_messages(
            lead, tone="consultative", pitch_goal=pitch_goal, sender_name=sender_name, sender_company=sender_company
        )
    )
    return lead

from __future__ import annotations

from typing import Any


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


def regenerate_outreach_for_tone(
    lead: dict[str, Any],
    *,
    tone: str,
    pitch_goal: str,
    sender_name: str,
    sender_company: str,
) -> dict[str, str]:
    """Regenerate personalized Email & WhatsApp copy for a chosen outreach tone."""
    business = lead["business_name"]
    contact = lead.get("contact_name") or ""
    first_name = contact.split()[0] if contact else ""
    greeting = first_name if first_name else f"{business} team"
    area_or_city = lead.get("area") or lead.get("city") or "your area"
    street_hint = lead.get("address", "").split(",")[0] or area_or_city
    has_website = bool(lead.get("website"))
    cat_lower = (lead.get("category") or "local").lower()
    pitch_clean = pitch_goal.rstrip(".")

    if tone == "ultra_short":
        subject = f"{business} + {sender_company}"
        email_body = (
            f"Hi {greeting},\n\n"
            f"Quick question — are you looking at {pitch_clean} for {business} in {area_or_city} this quarter?\n\n"
            f"We've been helping similar {cat_lower} venues capture more direct bookings without extra admin.\n\n"
            f"Worth a 5-min look?\n\n"
            f"— {sender_name}, {sender_company}"
        )
        whatsapp = (
            f"Hi {greeting}, {sender_name} ({sender_company}). Quick question — are you exploring {pitch_clean} for {business} right now? "
            f"Happy to share a 60-sec example."
        )
    elif tone == "casual":
        hook = (
            f"spotted {business} on {street_hint} and noticed there's no direct site linked on maps yet"
            if not has_website
            else f"checked out {business}'s site while looking at top {cat_lower} spots in {area_or_city}"
        )
        subject = f"Saw {business} in {area_or_city}"
        email_body = (
            f"Hey {greeting},\n\n"
            f"I {hook}. Really solid local presence.\n\n"
            f"I'm {sender_name} at {sender_company} — we help {cat_lower} teams set up {pitch_clean} so more local visitors convert directly instead of slipping away.\n\n"
            f"Mind if I send over a quick custom teardown I mocked up for {business}?\n\n"
            f"Cheers,\n{sender_name}"
        )
        whatsapp = (
            f"Hey {greeting}! {sender_name} here from {sender_company}. I {hook} — put together a quick 2-step idea on {pitch_clean} for {business}. Want me to drop it here?"
        )
    else:
        obs = (
            f"While reviewing {cat_lower} listings in {area_or_city}, I noticed {business} on {street_hint} currently has no direct website attached to its public listing."
            if not has_website
            else f"While reviewing {cat_lower} businesses around {area_or_city}, I took a look at {business}'s online presence on {street_hint}."
        )
        subject = (
            f"Quick idea for {business} ({area_or_city})"
            if not first_name
            else f"{first_name} — quick idea for {business}"
        )
        email_body = (
            f"Hi {greeting},\n\n"
            f"{obs}\n\n"
            f"At {sender_company}, we partner with {cat_lower} operators to deploy {pitch_clean}, turning high-intent local searches into direct revenue.\n\n"
            f"I prepared a brief 3-point opportunity note specific to {business}. Would you like me to share it?\n\n"
            f"Best regards,\n{sender_name}\n{sender_company}"
        )
        whatsapp = (
            f"Hi {greeting}, {sender_name} from {sender_company}. I ran a quick visibility check on {business} in {area_or_city} and spotted an immediate win around {pitch_clean}. "
            f"Would you like me to send the 3-bullet summary?"
        )

    return {
        "personalized_email_subject": subject,
        "personalized_email_body": email_body,
        "personalized_whatsapp": whatsapp,
    }


def generate_followup_sequence(
    lead: dict[str, Any],
    *,
    pitch_goal: str,
    sender_name: str,
    sender_company: str,
) -> list[dict[str, str]]:
    """Build a 3-touch Day 1 / Day 3 / Day 7 follow-up sequence for both WhatsApp and Email."""
    business = lead["business_name"]
    contact = lead.get("contact_name") or ""
    first_name = contact.split()[0] if contact else ""
    greeting = first_name if first_name else f"{business} team"
    area_or_city = lead.get("area") or lead.get("city") or "your area"
    pitch_clean = pitch_goal.rstrip(".")

    return [
        {
            "step": "Day 1 · First Touch",
            "goal": "Warm opener referencing their local presence",
            "email_subject": lead.get("personalized_email_subject") or f"Quick idea for {business}",
            "email_body": lead.get("personalized_email_body") or "",
            "whatsapp": lead.get("personalized_whatsapp") or "",
        },
        {
            "step": "Day 3 · Friendly Nudge",
            "goal": "Short follow-up sharing a concrete quick win",
            "email_subject": f"Re: Quick idea for {business}",
            "email_body": (
                f"Hi {greeting},\n\n"
                f"Just bumping this in case my earlier note got buried during a busy week at {business}.\n\n"
                f"We recently helped another local business near {area_or_city} implement {pitch_clean} in under 7 days with zero downtime.\n\n"
                f"Happy to send a 60-second screen recording showing how it would look for {business} — should I share the link?\n\n"
                f"Best,\n{sender_name}\n{sender_company}"
            ),
            "whatsapp": (
                f"Hi {greeting}, quick follow-up from {sender_name} ({sender_company}). "
                f"I put together a 60-second preview of how {pitch_clean} could work for {business} in {area_or_city}. Mind if I drop the link here?"
            ),
        },
        {
            "step": "Day 7 · Final Value Note",
            "goal": "Low-pressure closing check-in",
            "email_subject": f"Closing the loop — {business}",
            "email_body": (
                f"Hi {greeting},\n\n"
                f"I won't keep crowding your inbox. If {pitch_clean} isn't a priority for {business} right now, totally understand.\n\n"
                f"Feel free to reply anytime if you'd like to revisit this later this season.\n\n"
                f"Wishing you a great week,\n{sender_name} · {sender_company}"
            ),
            "whatsapp": (
                f"Hi {greeting}, {sender_name} here — last quick check-in so I don't spam you! "
                f"If {pitch_clean} isn't on the radar for {business} right now, no worries at all. Wishing your team a strong week ahead."
            ),
        },
    ]


def score_and_craft_outreach(
    lead: dict[str, Any],
    *,
    pitch_goal: str,
    sender_name: str,
    sender_company: str,
) -> dict[str, Any]:
    """Compute Lead Score (0-100), plain-English buying signals, and personalized Email & WhatsApp drafts."""
    score = 30
    signals: list[str] = []
    gaps: list[str] = []

    has_phone = bool(lead.get("phone"))
    has_wa = bool(lead.get("whatsapp_number"))
    has_email = bool(lead.get("email"))
    has_website = bool(lead.get("website"))
    has_contact = bool(lead.get("contact_name"))
    site_audit = lead.get("_site_audit") or {}

    if has_email:
        score += 22
        signals.append("Public email found")
    if has_phone:
        score += 18
        signals.append("Phone number available")
    if has_wa:
        score += 6
    if site_audit.get("wa_on_site"):
        score += 8
        signals.append("WhatsApp chat button active on website")
    if has_contact:
        score += 12
        signals.append(f"Decision-maker identified: {lead['contact_name']}")
    if lead.get("address"):
        score += 4
    if lead.get("opening_hours"):
        score += 3
        signals.append("Active operating hours listed")

    if not has_website:
        score += 12
        gaps.append("No website listed publicly — high urgency for online visibility")
        signals.append("No public website listed")
    else:
        if site_audit.get("https") is False:
            score += 6
            gaps.append("Website lacks HTTPS security padlock — easy trust & conversion fix")
            signals.append("Website not using HTTPS")
        if site_audit.get("has_viewport") is False:
            score += 5
            gaps.append("Website isn't mobile-friendly — losing phone visitors")
            signals.append("Not mobile-optimized")
        if site_audit.get("has_booking_or_order") is False:
            score += 6
            gaps.append("No obvious online booking or ordering button on homepage")
            signals.append("No online booking/order button")
        elif site_audit.get("has_booking_or_order") is True:
            signals.append("Accepts online bookings/orders — pitch higher conversion")
        if site_audit.get("has_marketing_pixel"):
            score += 5
            signals.append("Runs marketing analytics/ad tracking — growth-minded buyer")
        if site_audit.get("copyright_year") and int(site_audit["copyright_year"]) <= 2023:
            score += 5
            gaps.append(f"Website footer still shows {site_audit['copyright_year']} — prime redesign candidate")
            signals.append(f"Outdated footer year ({site_audit['copyright_year']})")
        if site_audit.get("platform"):
            signals.append(f"Built on {site_audit['platform']}")

    if lead.get("instagram") or lead.get("facebook"):
        signals.append("Active social profile linked")

    score = max(18, min(98, score))

    if has_wa and (
        site_audit.get("wa_on_site")
        or not has_email
        or lead.get("category_id") in {"restaurants", "cafes", "salons_spas", "auto_repair", "retail_boutiques"}
    ):
        recommended_channel = "whatsapp"
    elif has_email:
        recommended_channel = "email"
    elif has_wa:
        recommended_channel = "whatsapp"
    else:
        recommended_channel = "email"

    business = lead["business_name"]
    contact = lead.get("contact_name") or ""
    first_name = contact.split()[0] if contact else ""
    greeting_name = first_name if first_name else f"{business} team"
    area_or_city = lead.get("area") or lead.get("city") or "your area"
    sub_cat = lead.get("sub_category") or lead.get("category")
    street_hint = lead.get("address").split(",")[0] if lead.get("address") else area_or_city

    strategy_parts: list[str] = []
    if contact:
        strategy_parts.append(f"Address {contact} directly by name.")
    else:
        strategy_parts.append(f"Ask for the owner or general manager at {business} ({street_hint}).")

    if gaps:
        strategy_parts.append(f"Open with a real observation: {gaps[0]}.")
    else:
        strategy_parts.append(
            f"Reference their local presence in {area_or_city} and position \"{pitch_goal}\" as a quick revenue lift."
        )

    if recommended_channel == "whatsapp" and has_wa:
        strategy_parts.append(
            "Start on WhatsApp with a friendly 2-sentence note; follow up by email if there is no reply in 48 hours."
        )
    elif has_email:
        strategy_parts.append(
            "Send a short plain-text email first with one specific idea, then follow up on WhatsApp or phone 2 days later."
        )
    elif has_phone:
        strategy_parts.append(
            "This looks like a landline: call during off-peak hours and ask for the best email or mobile."
        )
    else:
        strategy_parts.append("No phone or email is public: visit in person or message them on social media.")

    approach_strategy = " ".join(strategy_parts)

    observation_line = (
        f"I noticed {business} on {street_hint} doesn't currently link a direct website on public listings, which means local customers searching in {area_or_city} often end up on third-party apps."
        if not has_website
        else (
            f"I took a quick look at {business}'s website and noticed there isn't a clear mobile booking or ordering button right on the front page."
            if site_audit.get("has_booking_or_order") is False
            else f"I've been researching standout {sub_cat.lower()} businesses around {area_or_city} and came across {business} on {street_hint}."
        )
    )

    email_subject = (
        f"Quick idea for {business} in {area_or_city}"
        if not first_name
        else f"{first_name} — quick idea for {business}"
    )

    email_body = (
        f"Hi {greeting_name},\n\n"
        f"{observation_line}\n\n"
        f"At {sender_company}, we help local {lead['category'].lower()} teams roll out {pitch_goal.rstrip('.')} without disrupting daily operations.\n\n"
        f"If it's useful, I put together a quick 2-minute breakdown tailored to {business} in {area_or_city}. Worth sending over?\n\n"
        f"Best,\n"
        f"{sender_name}\n"
        f"{sender_company}"
    )

    wa_hook = (
        f"noticed {business} in {area_or_city} doesn't have a direct website linked yet"
        if not has_website
        else f"was looking at {business} in {area_or_city}"
    )
    whatsapp_msg = (
        f"Hi {greeting_name}, {sender_name} from {sender_company} here. "
        f"I {wa_hook} and wanted to share a quick way local {lead['category'].lower()} owners are using {pitch_goal.rstrip('.')} to win more direct customers. "
        f"Open to a 60-second look?"
    )

    lead["lead_score"] = score
    lead["signals"] = signals
    lead["approach_strategy"] = approach_strategy
    lead["recommended_channel"] = recommended_channel
    lead["personalized_email_subject"] = email_subject
    lead["personalized_email_body"] = email_body
    lead["personalized_whatsapp"] = whatsapp_msg
    lead.pop("_site_audit", None)
    return lead

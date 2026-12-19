"""What a business is missing, what you could sell it, and why it got its score.

Everything here is worked out from facts the search already saved (the public
listing and one look at the website). It is plain rules, not a language model,
so the same facts always give the same answer and every line can be explained.
"""
from __future__ import annotations

import re
from typing import Any, Optional

SLOW_MS = 3000

# key: (title, why it matters, what you could offer, what to say in a first message)
PROBLEMS: dict[str, tuple[str, str, str, str]] = {
    "no_website": (
        "No website on the public listing",
        "People who find them on a map have nowhere to read more. They may have a site that is not listed, so ask first.",
        "A simple website with prices, photos and a contact button",
        "I could not find a website for {name} on its public listing",
    ),
    "unreachable": (
        "Their website did not open for us",
        "It may be down, or it may block automatic visits. Open it yourself before you mention it.",
        "Fixing or rebuilding the website",
        "",
    ),
    "no_https": (
        "Website opens without the secure padlock",
        "Browsers mark pages without https as not secure, which puts visitors off.",
        "A security certificate and a redirect to https",
        "I noticed the {name} website opens without the secure padlock",
    ),
    "not_mobile": (
        "Website is not set up for phones",
        "The page has no mobile setting, so phone visitors see a tiny desktop page.",
        "A mobile-friendly redesign",
        "I opened the {name} website on a phone layout and it is hard to read",
    ),
    "slow": (
        "Website is slow to answer",
        "The first page took {seconds} seconds to reach our server. Many visitors leave before that.",
        "Faster hosting and smaller pages",
        "I noticed the first page of the {name} website takes a while to load",
    ),
    "no_booking": (
        "No booking or ordering found on the first page",
        "We did not see words such as book, order, menu or appointment. Visitors have to call.",
        "Online booking, ordering or an enquiry form",
        "I did not see a way to book or order on the first page of the {name} website",
    ),
    "no_title": (
        "Page has no title for Google",
        "Google shows the title as the blue link, so a missing one costs visits.",
        "Basic SEO: titles, descriptions and headings",
        "I noticed the {name} website has no page title for Google to show",
    ),
    "no_description": (
        "No description for Google",
        "Google has to guess the text under the link.",
        "Basic SEO: titles, descriptions and headings",
        "I noticed the {name} website has no description for Google results",
    ),
    "hidden_from_google": (
        "First page tells Google not to list it",
        "The page carries a noindex setting, so it will not show in search results.",
        "Fixing the search settings and basic SEO",
        "I noticed the {name} website has a setting that asks Google not to list it",
    ),
    "old_footer": (
        "Website footer still says {year}",
        "It makes the business look closed or out of date.",
        "A content refresh or a redesign",
        "I noticed the footer of the {name} website still says {year}",
    ),
    "no_analytics": (
        "No visitor tracking found",
        "They probably cannot see how many people visit or where they come from.",
        "Visitor tracking and a monthly report",
        "",
    ),
    "no_social": (
        "No Instagram or Facebook link found",
        "We looked at the public listing and, where there is one, the website. They may have a page that is not linked.",
        "Social media setup and posts",
        "",
    ),
}
# The same findings, worded for the business owner who will read the proposal.
FOR_CLIENT = {
    "no_website": ("Your public listing has no website", "People who find you on a map cannot read more about you."),
    "no_https": ("Your website opens without the secure padlock", "Browsers show it as not secure, which puts visitors off."),
    "not_mobile": ("Your website is hard to use on a phone", "Visitors on a phone have to zoom in to read it."),
    "slow": ("Your website is slow to open", "Some visitors leave before the first page appears."),
    "no_booking": ("There is no clear way to book or order online", "Visitors have to call, and some will not."),
    "no_title": ("Your website has no title for Google", "The title is the link people see in search results."),
    "no_description": ("Your website has no description for Google", "Google has to guess the text under your link."),
    "hidden_from_google": ("Your website asks Google not to list it", "It may not show when people search for you."),
    "old_footer": ("Your website still says {year} at the bottom", "It can make the business look closed."),
    "no_analytics": ("Your website does not seem to count its visitors", "It is hard to know what works without numbers."),
    "no_social": ("I could not find a social page linked to your business", "Photos and reviews there help people choose."),
}
# Biggest first: the order problems are shown in and the order messages pick from.
ORDER = list(PROBLEMS)
BIG = {"no_website", "unreachable", "no_https", "not_mobile", "hidden_from_google"}


def audit_of(lead: dict[str, Any]) -> dict[str, Any]:
    """The saved website check. Leads saved before it existed still carry the
    main findings as signal texts, so read those back instead of showing nothing."""
    audit = lead.get("_site_audit") or lead.get("site_audit")
    if audit:
        return dict(audit)
    out: dict[str, Any] = {}
    for signal in lead.get("signals") or []:
        if signal == "Website not using HTTPS":
            out["https"] = False
        elif signal == "Not mobile-optimized":
            out["has_viewport"] = False
        elif signal == "No online booking/order button":
            out["has_booking_or_order"] = False
        elif signal.startswith("Accepts online bookings"):
            out["has_booking_or_order"] = True
        elif signal.startswith("Runs marketing analytics"):
            out["has_marketing_pixel"] = True
        elif signal.startswith("WhatsApp chat button"):
            out["wa_on_site"] = True
        elif signal.startswith("Outdated footer year"):
            out["copyright_year"] = int(re.sub(r"\D", "", signal) or 0)
        elif signal.startswith("Built on "):
            out["platform"] = signal[len("Built on "):]
    return out


# Points out of 100: up to 50 for being easy to reach, up to 50 for having something to fix.
# A business that is easy to reach but needs nothing is not a good prospect, and neither
# is one with many problems and no way to contact it.
HALF = 50
REACH = [
    ("email", "Has a public email", 18),
    ("phone", "Has a phone number", 14),
    ("whatsapp_number", "Mobile number that can be on WhatsApp", 6),
    ("contact_name", "Owner or manager name is public", 8),
    ("address", "Address is listed", 2),
    ("opening_hours", "Opening hours are listed", 2),
]
NEED = {
    "no_website": 40,
    "unreachable": 10,
    "no_https": 10,
    "not_mobile": 12,
    "slow": 6,
    "no_booking": 10,
    "no_title": 5,
    "no_description": 4,
    "hidden_from_google": 8,
    "old_footer": 6,
    "no_analytics": 5,
    "no_social": 5,
}


def score_parts(lead: dict[str, Any], audit: dict[str, Any]) -> list[dict[str, Any]]:
    """Every point in the score. outreach.py adds these up; the page lists them."""
    parts = [{"label": label, "points": points, "group": "reach"} for key, label, points in REACH if lead.get(key)]
    room = HALF
    for problem in find_problems(lead, audit):
        points = min(NEED[problem["key"]], room)
        room -= points
        if points:
            parts.append({"label": problem["title"], "points": points, "group": "need"})
    return parts


def total_score(parts: list[dict[str, Any]]) -> int:
    return sum(p["points"] for p in parts)


def find_problems(lead: dict[str, Any], audit: Optional[dict[str, Any]] = None) -> list[dict[str, str]]:
    audit = audit_of(lead) if audit is None else audit
    found: set[str] = set()
    if not lead.get("website"):
        found.add("no_website")
    elif audit.get("unreachable"):
        found.add("unreachable")
    else:
        for key, when in {
            "no_https": audit.get("https") is False,
            "not_mobile": audit.get("has_viewport") is False,
            "slow": int(audit.get("load_ms") or 0) > SLOW_MS,
            "no_booking": audit.get("has_booking_or_order") is False,
            "no_title": audit.get("has_title") is False,
            "no_description": audit.get("has_description") is False,
            "hidden_from_google": bool(audit.get("noindex")),
            "old_footer": bool(audit.get("copyright_year")) and int(audit["copyright_year"]) <= 2023,
            "no_analytics": audit.get("has_marketing_pixel") is False,
        }.items():
            if when:
                found.add(key)
    if not (lead.get("instagram") or lead.get("facebook") or lead.get("linkedin")):
        found.add("no_social")
    words = {
        "name": lead.get("business_name") or "your",
        "year": audit.get("copyright_year") or "",
        "seconds": round(int(audit.get("load_ms") or 0) / 1000, 1),
    }
    out = []
    for key in (k for k in ORDER if k in found):
        title, why, offer, opener = (text.format(**words) for text in PROBLEMS[key])
        out.append(
            {"key": key, "title": title, "why": why, "offer": offer, "opener": opener, "level": "big" if key in BIG else "small"}
        )
    return out


def _website(lead: dict[str, Any], audit: dict[str, Any]) -> dict[str, Any]:
    state = (
        "none" if not lead.get("website")
        else "unreachable" if audit.get("unreachable")
        else "checked" if audit.get("https") is not None or audit.get("has_viewport") is not None
        else "not_checked"
    )
    checks: list[dict[str, Any]] = []
    if state == "checked":
        for key, good, bad in [
            ("https", "Opens with the secure padlock", "No secure padlock"),
            ("has_viewport", "Set up for phones", "Not set up for phones"),
            ("has_title", "Has a title for Google", "No title for Google"),
            ("has_description", "Has a description for Google", "No description for Google"),
            ("has_h1", "Has a main heading", "No main heading"),
            ("has_booking_or_order", "Booking or ordering found", "No booking or ordering found"),
            ("has_marketing_pixel", "Measures visitors", "No visitor tracking found"),
        ]:
            if audit.get(key) is not None:
                checks.append({"ok": bool(audit[key]), "label": good if audit[key] else bad})
        if audit.get("load_ms"):
            ms = int(audit["load_ms"])
            checks.append({"ok": ms <= SLOW_MS, "label": f"First page reached us in {ms / 1000:.1f} seconds"})
        if audit.get("noindex"):
            checks.append({"ok": False, "label": "Asks Google not to list it"})
    return {
        "state": state,
        "checks": checks,
        "platform": audit.get("platform") or "",
        "checked_at": audit.get("checked_at") or (lead.get("crawled_at") if state == "checked" else None),
    }


def _contacts(lead: dict[str, Any], audit: dict[str, Any]) -> dict[str, Any]:
    phone, email = lead.get("phone") or "", lead.get("email") or ""
    phone_info = email_info = None
    if phone:
        good = phone.startswith("+")
        phone_info = {
            "ok": good,
            "label": ("Valid mobile number" if lead.get("whatsapp_number") else "Valid number, probably a landline")
            if good
            else "Number shown as listed, could not be confirmed as valid",
            "source": "their website" if audit.get("phone") == phone and audit.get("phone_from") == "website" else "",
        }
    if email:
        same = audit.get("email") == email  # an address typed in later was never checked
        accepts = audit.get("email_domain_ok") if same else None
        email_info = {
            "ok": accepts,
            "label": {True: "Their domain accepts email", False: "Their domain does not accept email"}.get(
                accepts, "Not checked"
            ),
            "source": "their website" if same and audit.get("email_from") == "website" else "",
        }
    return {"phone": phone_info, "email": email_info, "checked_at": audit.get("checked_at") or lead.get("crawled_at")}


def analyse(lead: dict[str, Any]) -> dict[str, Any]:
    audit = audit_of(lead)
    parts = score_parts(lead, audit)
    # A lead edited or scored earlier may not add up any more. Say so rather than show a wrong sum.
    adds_up = total_score(parts) == int(lead.get("lead_score") or 0)
    return {
        "problems": find_problems(lead, audit),
        "website": _website(lead, audit),
        "contacts": _contacts(lead, audit),
        "score_parts": parts if adds_up else [],
    }


def peers(leads: list[dict[str, Any]]) -> dict[str, int]:
    """How the businesses in one list compare. Counts only, never names."""
    audits = [audit_of(lead) for lead in leads if lead.get("website")]
    checked = [a for a in audits if not a.get("unreachable") and (a.get("https") is not None or a.get("has_viewport") is not None)]
    return {
        "total": len(leads),
        "with_website": len(audits),
        "with_email": sum(1 for x in leads if x.get("email")),
        "with_social": sum(1 for x in leads if x.get("instagram") or x.get("facebook") or x.get("linkedin")),
        "sites_checked": len(checked),
        "mobile_ready": sum(1 for a in checked if a.get("has_viewport")),
        "with_booking": sum(1 for a in checked if a.get("has_booking_or_order")),
    }


def proposal(lead: dict[str, Any], pitch_goal: str, sender_name: str, sender_company: str) -> dict[str, Any]:
    """A first draft the customer edits. No prices, results or past clients: we do not know those."""
    # Five is enough to talk about; a long list of faults reads like an attack.
    problems = [p for p in find_problems(lead) if p["key"] in FOR_CLIENT][:5]
    year = audit_of(lead).get("copyright_year") or ""
    noticed = {p["key"]: FOR_CLIENT[p["key"]] for p in problems}
    name = lead["business_name"]
    work: list[dict[str, str]] = [{"title": pitch_goal.rstrip("."), "detail": f"Set up for {name} and tested with you before it goes live."}]
    seen = {pitch_goal.rstrip(".").lower()}
    for p in problems:
        if p["offer"].lower() not in seen:
            seen.add(p["offer"].lower())
            work.append({"title": p["offer"], "detail": noticed[p["key"]][1]})
    return {
        "business_name": name,
        "contact_name": lead.get("contact_name") or "",
        "address": lead.get("address") or "",
        "sender_name": sender_name,
        "sender_company": sender_company,
        "intro": f"Thank you for your time. This is what I noticed about {name} online, and what I suggest we do about it.",
        "findings": [{"title": title.format(year=year), "why": why} for title, why in noticed.values()],
        "work": work,
        "next_steps": ["Reply with any questions or changes", "Agree the price and the start date", "I start the work and keep you updated"],
    }

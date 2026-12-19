import pytest

import analysis
from auth import redact_lead_dict
from models import LeadUpdateRequest
from outreach import generate_followup_sequence, score_and_craft_outreach, write_messages
from sample_data import sample_run

SENDER = {"pitch_goal": "Online booking", "sender_name": "Asha", "sender_company": "Northline"}


def lead(**extra):
    return {
        "business_name": "Blue Fig", "category": "Restaurants & Dining", "contact_name": "", "phone": "+1 512-555-0101",
        "whatsapp_number": "", "email": "", "website": "", "address": "", "area": "Downtown", "city": "Austin",
        "opening_hours": "", "instagram": "", "facebook": "", "linkedin": "", **extra,
    }


def keys(x):
    return [p["key"] for p in analysis.find_problems(x)]


def test_score_is_the_sum_of_its_parts():
    for x in sample_run()["leads"]:
        parts = analysis.analyse(x)["score_parts"]
        assert parts and analysis.total_score(parts) == x["lead_score"]


def test_an_edited_lead_does_not_show_a_sum_that_is_wrong():
    x = score_and_craft_outreach(lead(), **SENDER)
    assert analysis.analyse({**x, "email": "added@later.com"})["score_parts"] == []


def test_problems_come_from_facts_only():
    assert keys(lead(instagram="x")) == ["no_website"]
    checked = {"https": True, "has_viewport": True}
    assert keys(lead(website="https://a.com", instagram="x", site_audit=checked)) == []
    assert keys(lead(website="https://a.com", instagram="x", site_audit={**checked, "load_ms": 4200})) == ["slow"]
    # A site that did not open tells us nothing about https, phones or booking.
    assert keys(lead(website="https://a.com", instagram="x", site_audit={"unreachable": True})) == ["unreachable"]


def test_older_leads_keep_their_findings():
    old = lead(website="http://a.com", signals=["Website not using HTTPS", "Outdated footer year (2019)"], instagram="x")
    assert keys(old) == ["no_https", "old_footer"]


def test_email_is_only_called_checked_when_that_address_was():
    x = lead(email="a@b.com", site_audit={"email": "a@b.com", "email_domain_ok": True, "email_from": "website"})
    assert analysis.analyse(x)["contacts"]["email"] == {"ok": True, "label": "Their domain accepts email", "source": "their website"}
    assert analysis.analyse({**x, "email": "new@b.com"})["contacts"]["email"]["label"] == "Not checked"


CLAIMS = ("we recently", "we've been helping", "i put together", "i prepared", "i ran a", "zero downtime", "revenue", "—")


@pytest.mark.parametrize("tone", ["consultative", "casual", "ultra_short"])
def test_messages_never_claim_work_we_cannot_know_about(tone):
    for x in (lead(), lead(website="https://a.com"), lead(website="https://a.com", site_audit={"unreachable": True}, contact_name="Sam Okafor")):
        texts = [*write_messages(x, tone=tone, **SENDER).values()]
        for step in generate_followup_sequence(x, **SENDER):
            texts += [step["email_subject"], step["email_body"], step["whatsapp"]]
        for text in texts:
            assert not [c for c in CLAIMS if c in text.lower()], text
            assert "{" not in text and "did not open" not in text


def test_proposal_lists_each_offer_once_and_no_price():
    p = analysis.proposal(lead(website="http://a.com", site_audit={"https": False, "has_title": False, "has_description": False}), "Online booking", "Asha", "Northline")
    titles = [w["title"] for w in p["work"]]
    assert titles[0] == "Online booking" and len(titles) == len(set(titles))
    assert "$" not in str(p) and "₹" not in str(p)


def test_hidden_leads_do_not_give_the_owner_or_exact_spot_away():
    x = redact_lead_dict(lead(signals=["Decision-maker identified: Sam Okafor", "No social"], lat=30.26715, lon=-97.74306, site_audit={"email": "sam@a.com"}))
    assert "Sam" not in str(x) and "sam@a.com" not in str(x)
    assert (x["lat"], x["lon"]) == (30.27, -97.74)


def test_follow_up_date_must_be_real():
    assert LeadUpdateRequest(follow_up_on="2026-12-24").follow_up_on == "2026-12-24"
    assert LeadUpdateRequest(follow_up_on="").follow_up_on == ""
    for bad in ("2026-13-40", "tomorrow", "0001-01-01"):
        with pytest.raises(ValueError):
            LeadUpdateRequest(follow_up_on=bad)


def test_peers_count_only_sites_that_opened():
    ok = {"https": True, "has_viewport": True, "has_booking_or_order": False}
    got = analysis.peers([lead(), lead(website="https://a.com", site_audit=ok), lead(website="https://b.com", site_audit={"unreachable": True})])
    assert (got["total"], got["with_website"], got["sites_checked"], got["mobile_ready"], got["with_booking"]) == (3, 2, 1, 1, 0)


def test_a_business_that_needs_nothing_scores_below_one_that_does():
    fine = {"https": True, "has_viewport": True, "has_booking_or_order": True, "has_marketing_pixel": True}
    reach = {"email": "a@b.com", "whatsapp_number": "1", "contact_name": "Sam", "address": "x", "opening_hours": "x", "instagram": "x"}
    good = score_and_craft_outreach(lead(website="https://a.com", _site_audit=fine, **reach), **SENDER)["lead_score"]
    needy = score_and_craft_outreach(lead(website="http://a.com", _site_audit={**fine, "https": False, "has_viewport": False}, **reach), **SENDER)["lead_score"]
    worst = {k: False for k in ("https", "has_viewport", "has_booking_or_order", "has_title", "has_description", "has_marketing_pixel")}
    top = score_and_craft_outreach(lead(website="http://a.com", _site_audit=worst, **reach), **SENDER)["lead_score"]
    assert good == 50 < needy < top <= 100

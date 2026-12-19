from datetime import datetime, timedelta, timezone

import auth
import billing

IST = timezone(timedelta(hours=5, minutes=30))
PACK = {"id": "growth", "credits": 600, "prices": {"INR": 49900, "USD": 1200}}


def test_new_accounts_get_five_free_leads():
    assert auth.PLAN_CONFIGS["free_trial"]["credits"] == 5


def test_twenty_percent_off_until_the_end_of_31_december():
    last_day = datetime(2026, 12, 31, 23, 0, tzinfo=IST)
    assert billing.price_for(PACK, "USD", last_day) == 960
    assert billing.price_for(PACK, "INR", last_day) == 39920


def test_offer_ends_by_itself_and_the_list_price_comes_back():
    after = datetime(2027, 1, 1, 0, 0, tzinfo=IST)
    assert billing.price_for(PACK, "USD", after) == 1200
    assert billing.discount_active(datetime(2026, 12, 31, 23, 59, tzinfo=IST))
    assert not billing.discount_active(after)


def test_pricing_page_shows_both_prices_while_the_offer_runs():
    pack = next(p for p in billing.public_packs() if p["id"] == "growth")
    assert pack["list_prices"]["USD"] == 12
    assert pack["prices"]["USD"] == (12 if not billing.discount_active() else 9.6)

"""Credit packs and Razorpay checkout for Toolyconvert Leads.

Model (first stage, kept deliberately simple and cheap):
- One-time credit packs, no subscriptions. 1 credit = 1 business lead revealed
  in full (name, phone, email, website, address, outreach drafts).
- Credits never expire. Buying any pack lifts the account off the free trial.

Flow (same safety rules as Toolyconvert Studio):
1. POST /api/billing/orders creates a Razorpay Order and a local payment_orders
   row (status "created").
2. Razorpay Checkout runs in the browser and returns order id, payment id and a
   signature. POST /api/billing/verify checks HMAC(order|payment, key secret)
   and adds the credits.
3. The webhook (payment.captured / order.paid) does the same, so credits arrive
   even if the browser closes. storage.mark_order_paid adds credits exactly once.
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import os
from datetime import datetime, timedelta, timezone
from typing import Any, Optional

import httpx

API = "https://api.razorpay.com/v1"

# Prices are in the smallest unit (paise / cents). Keep these low for launch.
CREDIT_PACKS: list[dict[str, Any]] = [
    {
        "id": "starter",
        "label": "Starter",
        "credits": 200,
        "prices": {"INR": 19900, "USD": 500},
        "blurb": "Try real outreach in one or two cities.",
    },
    {
        "id": "growth",
        "label": "Growth",
        "credits": 600,
        "prices": {"INR": 49900, "USD": 1200},
        "blurb": "For freelancers and small agencies prospecting every week.",
        "popular": True,
    },
    {
        "id": "agency",
        "label": "Agency",
        "credits": 1500,
        "prices": {"INR": 99900, "USD": 2500},
        "blurb": "For teams running campaigns across many cities.",
    },
]

CURRENCIES = ("USD", "INR")  # USD is the default, as on Studio

# Launch offer: 20% off every pack until the end of 31 Dec 2026 (India time).
DISCOUNT_PERCENT = 20
_IST = timezone(timedelta(hours=5, minutes=30))
DISCOUNT_ENDS = datetime(2026, 12, 31, 23, 59, 59, tzinfo=_IST)


def discount_active(now: Optional[datetime] = None) -> bool:
    return (now or datetime.now(_IST)) <= DISCOUNT_ENDS


def price_for(pack: dict[str, Any], currency: str, now: Optional[datetime] = None) -> int:
    """What the customer pays, in the smallest unit. The server decides, never the page."""
    base = int(pack["prices"][currency])
    if not discount_active(now):
        return base
    return round(base * (100 - DISCOUNT_PERCENT) / 100)


def get_pack(pack_id: str) -> Optional[dict[str, Any]]:
    return next((p for p in CREDIT_PACKS if p["id"] == pack_id), None)


def public_packs() -> list[dict[str, Any]]:
    out = []
    for p in CREDIT_PACKS:
        out.append(
            {
                "id": p["id"],
                "label": p["label"],
                "credits": p["credits"],
                "blurb": p["blurb"],
                "popular": bool(p.get("popular")),
                "prices": {cur: price_for(p, cur) / 100 for cur in p["prices"]},
                "list_prices": {cur: amt / 100 for cur, amt in p["prices"].items()},

            }
        )
    return out


def _key_id() -> str:
    return os.getenv("RAZORPAY_KEY_ID", "").strip()


def _key_secret() -> str:
    return os.getenv("RAZORPAY_KEY_SECRET", "").strip()


def is_configured() -> bool:
    return bool(_key_id() and _key_secret())


def is_test_mode() -> bool:
    return _key_id().startswith("rzp_test_")


def test_checkout_allowed(email: str) -> bool:
    """In production, test-mode keys only work for listed emails (like Studio)."""
    if not is_test_mode() or os.getenv("APP_ENV", "development") != "production":
        return True
    allowed = {e.strip().lower() for e in os.getenv("BILLING_TEST_EMAILS", "").split(",") if e.strip()}
    return email.strip().lower() in allowed


def key_id() -> str:
    return _key_id()


def hmac_hex(secret: str, message: bytes) -> str:
    return hmac.new(secret.encode("utf-8"), message, hashlib.sha256).hexdigest()


def signatures_match(expected: str, given: str) -> bool:
    return hmac.compare_digest(expected.encode("utf-8"), (given or "").encode("utf-8"))


def verify_checkout_signature(order_id: str, payment_id: str, signature: str) -> bool:
    expected = hmac_hex(_key_secret(), f"{order_id}|{payment_id}".encode("utf-8"))
    return signatures_match(expected, signature)


def verify_webhook_signature(raw_body: bytes, signature: str) -> bool:
    secret = os.getenv("RAZORPAY_WEBHOOK_SECRET", "").strip()
    if not secret or not signature:
        return False
    return signatures_match(hmac_hex(secret, raw_body), signature)


class RazorpayError(Exception):
    pass


async def create_order(*, amount: int, currency: str, receipt: str, notes: dict[str, str]) -> dict[str, Any]:
    auth = base64.b64encode(f"{_key_id()}:{_key_secret()}".encode()).decode()
    async with httpx.AsyncClient(timeout=15.0) as client:
        res = await client.post(
            f"{API}/orders",
            json={"amount": amount, "currency": currency, "receipt": receipt[:40], "notes": notes},
            headers={"Authorization": f"Basic {auth}"},
        )
    if res.status_code >= 300:
        # Never include the secret; Razorpay's error text is safe to log.
        raise RazorpayError(f"Razorpay order failed ({res.status_code}): {res.text[:300]}")
    return res.json()

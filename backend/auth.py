from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import re
import secrets
import time
from typing import Any, Optional

FREE_TRIAL_UNLOCKED_PER_RUN = 5
GUEST_UNLOCKED_PER_RUN = 3

PLAN_CONFIGS: dict[str, dict[str, Any]] = {
    "free_trial": {
        "id": "free_trial",
        "label": "Free Trial",
        "credits": 5,  # five free leads on sign-up, shown in full
        "unlocked_per_run": FREE_TRIAL_UNLOCKED_PER_RUN,
        "can_export_xlsx": False,
        "can_deep_scan": False,
        "price_monthly": 0,
        "price_annual": 0,
    },
    # Any account that has bought a credit pack (see billing.py).
    "credits": {
        "id": "credits",
        "label": "Paid credits",
        "credits": 0,
        "unlocked_per_run": 10000,
        "can_export_xlsx": True,
        "can_deep_scan": True,
        "price_monthly": 0,
        "price_annual": 0,
    },
    # Legacy beta tiers, kept so older accounts still load.
    "starter": {
        "id": "starter",
        "label": "Starter",
        "credits": 500,
        "unlocked_per_run": 10000,
        "can_export_xlsx": True,
        "can_deep_scan": True,
        "price_monthly": 29,
        "price_annual": 23,
    },
    "growth": {
        "id": "growth",
        "label": "Growth",
        "credits": 3000,
        "unlocked_per_run": 10000,
        "can_export_xlsx": True,
        "can_deep_scan": True,
        "price_monthly": 79,
        "price_annual": 63,
    },
    "agency_scale": {
        "id": "agency_scale",
        "label": "Agency Scale",
        "credits": 15000,
        "unlocked_per_run": 10000,
        "can_export_xlsx": True,
        "can_deep_scan": True,
        "price_monthly": 199,
        "price_annual": 159,
    },
}


def _secret_key() -> bytes:
    if os.getenv("APP_ENV") == "production" and len(os.getenv("AUTH_SECRET") or "") < 32:
        raise RuntimeError("AUTH_SECRET is missing or too short. Sign-in tokens could be forged without it.")
    raw = (
        os.getenv("AUTH_SECRET")
        or os.getenv("BLOB_READ_WRITE_TOKEN")
        or "vantage-local-dev-auth-secret-2026"
    )
    return hashlib.sha256(raw.encode("utf-8")).digest()


HASH_ROUNDS = 600_000  # OWASP's figure for PBKDF2-SHA256
_OLD_ROUNDS = 120_000  # hashes stored before the round count was part of them


def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), HASH_ROUNDS)
    return f"pbkdf2_sha256${HASH_ROUNDS}${salt}${dk.hex()}"


def needs_rehash(stored_hash: str) -> bool:
    return not stored_hash.startswith(f"pbkdf2_sha256${HASH_ROUNDS}$")


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        algo, *rounds, salt, expected_hex = stored_hash.split("$")
        if algo != "pbkdf2_sha256":
            return False
        dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), int(rounds[0]) if rounds else _OLD_ROUNDS)
        return hmac.compare_digest(dk.hex(), expected_hex)
    except Exception:
        return False


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(raw: str) -> bytes:
    pad = "=" * (-len(raw) % 4)
    return base64.urlsafe_b64decode(raw + pad)


def create_access_token(
    user_id: str, email: str, ttl_seconds: int = 60 * 60 * 24 * 30, version: int = 0
) -> str:
    payload = {
        "sub": user_id,
        "email": email.lower(),
        "exp": int(time.time()) + ttl_seconds,
        # Must match users.auth_version; a password reset bumps it.
        "v": int(version),
    }
    body = _b64url_encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    sig = _b64url_encode(hmac.new(_secret_key(), body.encode("ascii"), hashlib.sha256).digest())
    return f"{body}.{sig}"


def decode_access_token(token: str) -> Optional[dict[str, Any]]:
    try:
        body, sig = token.strip().split(".", 1)
        expected = _b64url_encode(hmac.new(_secret_key(), body.encode("ascii"), hashlib.sha256).digest())
        if not hmac.compare_digest(sig, expected):
            return None
        payload = json.loads(_b64url_decode(body).decode("utf-8"))
        if int(payload.get("exp", 0)) < int(time.time()):
            return None
        return payload
    except Exception:
        return None


def public_user_dict(user: dict[str, Any]) -> dict[str, Any]:
    plan_id = user.get("plan") or "free_trial"
    cfg = PLAN_CONFIGS.get(plan_id, PLAN_CONFIGS["free_trial"])
    credits_total = int(user.get("credits_total", cfg["credits"]))
    credits_used = int(user.get("credits_used", 0))
    return {
        "id": user["id"],
        "name": user.get("name", ""),
        "company": user.get("company", ""),
        "email": user.get("email", ""),
        "plan": plan_id,
        "plan_label": cfg["label"],
        "credits_total": credits_total,
        "credits_used": credits_used,
        "credits_remaining": max(0, credits_total - credits_used),
        "unlocked_per_run": cfg["unlocked_per_run"],
        "can_export_xlsx": cfg["can_export_xlsx"],
        "can_deep_scan": cfg["can_deep_scan"],
        "billing_status": user.get("billing_status", "trial"),
        "created_at": user.get("created_at", ""),
    }


def _mask_words(text: str) -> str:
    parts = [p for p in re.split(r"\s+", (text or "").strip()) if p]
    if not parts:
        return "Verified Business"
    masked = []
    for p in parts[:3]:
        clean = re.sub(r"[^a-zA-Z0-9]", "", p)
        if len(clean) <= 2:
            masked.append(clean[:1] + "••")
        else:
            masked.append(clean[:2] + "•" * min(5, len(clean) - 2))
    return " ".join(masked)


def _mask_phone(phone: str) -> str:
    if not phone:
        return ""
    digits = re.sub(r"\D", "", phone)
    prefix = "+•"
    if phone.startswith("+") and len(digits) >= 3:
        prefix = f"+{digits[:2]}"
    tail = digits[-2:] if len(digits) >= 4 else "••"
    return f"{prefix} (•••) •••-••{tail}"


def _mask_email(email: str) -> str:
    if not email or "@" not in email:
        return ""
    local, domain = email.split("@", 1)
    dom_parts = domain.split(".")
    tld = dom_parts[-1] if len(dom_parts) > 1 else "com"
    return f"{local[:2]}•••@••••.{tld}"


def get_unlocked_limit_for_viewer(user: Optional[dict[str, Any]]) -> int:
    if not user:
        return GUEST_UNLOCKED_PER_RUN
    plan_id = user.get("plan") or "free_trial"
    cfg = PLAN_CONFIGS.get(plan_id, PLAN_CONFIGS["free_trial"])
    return int(cfg["unlocked_per_run"])


def redact_lead_dict(lead: dict[str, Any]) -> dict[str, Any]:
    area_or_city = lead.get("area") or lead.get("city") or "Local Area"
    strategy = lead.get("approach_strategy") or ""
    teaser = " ".join(strategy.split()[:6])
    return {
        **{k: v for k, v in lead.items() if k != "site_audit"},
        "locked": True,
        # Older leads name the owner in a signal, and an exact spot on the map gives the business away.
        "signals": [s for s in (lead.get("signals") or []) if not s.startswith("Decision-maker")],
        "lat": round(lead["lat"], 2) if lead.get("lat") is not None else None,
        "lon": round(lead["lon"], 2) if lead.get("lon") is not None else None,
        "has_email": bool(lead.get("email")),
        "has_phone": bool(lead.get("phone")),
        "has_whatsapp": bool(lead.get("whatsapp_number")),
        "business_name": _mask_words(lead.get("business_name", "")),
        "contact_name": "Buy credits to reveal",
        "phone": _mask_phone(lead.get("phone", "")),
        "whatsapp_number": "",
        "email": _mask_email(lead.get("email", "")),
        "website": "https://••••••••.com" if lead.get("website") else "",
        "address": f"{area_or_city} · Buy credits to view street address",
        "opening_hours": "",
        "instagram": "",
        "linkedin": "",
        "facebook": "",
        "approach_strategy": f"{teaser}... [Buy a credit pack to see the full playbook]" if teaser else "Buy a credit pack to see the custom outreach strategy.",
        "personalized_email_subject": "Locked on the free plan",
        "personalized_email_body": "Buy a credit pack to unlock ready-to-send email and WhatsApp messages for this business.",
        "personalized_whatsapp": "Buy a credit pack to unlock 1-click WhatsApp messages for this business.",
        "notes": "",
        "outreach_events": [],
    }


def redact_run_for_viewer(run: dict[str, Any], user: Optional[dict[str, Any]]) -> dict[str, Any]:
    leads = run.get("leads") or []
    unlocked_limit = get_unlocked_limit_for_viewer(user)
    viewer_pub = public_user_dict(user) if user else None

    visible_leads: list[dict[str, Any]] = []
    locked_count = 0
    for idx, lead in enumerate(leads):
        if idx < unlocked_limit:
            visible_leads.append(
                {
                    **lead,
                    "locked": False,
                    "has_email": bool(lead.get("email")),
                    "has_phone": bool(lead.get("phone")),
                    "has_whatsapp": bool(lead.get("whatsapp_number")),
                }
            )
        else:
            locked_count += 1
            visible_leads.append(redact_lead_dict(lead))

    return {
        **run,
        "leads": visible_leads,
        "unlocked_count": len(leads) - locked_count,
        "locked_count": locked_count,
        "viewer_plan": viewer_pub["plan"] if viewer_pub else "guest",
        "viewer_plan_label": viewer_pub["plan_label"] if viewer_pub else "Guest Preview",
        "viewer_credits_remaining": viewer_pub["credits_remaining"] if viewer_pub else 0,
        "viewer_can_export_xlsx": viewer_pub["can_export_xlsx"] if viewer_pub else False,
        "viewer_can_deep_scan": viewer_pub["can_deep_scan"] if viewer_pub else False,
    }


def is_lead_locked_in_run(run: dict[str, Any], lead_id: str, user: Optional[dict[str, Any]]) -> bool:
    unlocked_limit = get_unlocked_limit_for_viewer(user)
    leads = run.get("leads") or []
    for idx, l in enumerate(leads):
        if l.get("id") == lead_id:
            return idx >= unlocked_limit
    return False

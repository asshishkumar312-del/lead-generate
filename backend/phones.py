"""Phone numbers as people write them -> one clean international format.

Directory entries come as "020 25676893", "+91 86056 89990" or two numbers in
one field. Only numbers that can be mobiles are offered for WhatsApp: a city
landline marked "WhatsApp ready" wastes the customer's time.
"""
from __future__ import annotations

import re
from urllib.parse import unquote

import phonenumbers
from phonenumbers import PhoneNumberFormat, PhoneNumberType

_MOBILE_TYPES = {PhoneNumberType.MOBILE, PhoneNumberType.FIXED_LINE_OR_MOBILE}


def _digits(text: str) -> str:
    return re.sub(r"\D", "", text)


def _split(raw: str) -> list[str]:
    parts: list[str] = []
    for chunk in re.split(r"[;,|]|\bor\b", raw):
        slashed = chunk.split("/")
        # "020/1234567" is one German-style number, "0201234567/0209876543" is two.
        if len(slashed) > 1 and all(len(_digits(p)) >= 7 for p in slashed):
            parts.extend(slashed)
        else:
            parts.append(chunk)
    return [p.strip() for p in parts if len(_digits(p)) >= 7]


def _parse(text: str, region: str) -> phonenumbers.PhoneNumber | None:
    try:
        number = phonenumbers.parse(text, (region or "").upper() or None)
    except phonenumbers.NumberParseException:
        return None
    return number if phonenumbers.is_valid_number(number) else None


def _display(number: phonenumbers.PhoneNumber) -> str:
    return phonenumbers.format_number(number, PhoneNumberFormat.INTERNATIONAL)


def clean_phone(raw: str, region: str = "") -> tuple[str, str]:
    """Returns (phone to show, WhatsApp digits or "")."""
    candidates = _split(unquote(raw or ""))
    valid = [n for n in (_parse(c, region) for c in candidates) if n]
    if not valid:
        return (candidates[0] if candidates else ""), ""
    mobile = next((n for n in valid if phonenumbers.number_type(n) in _MOBILE_TYPES), None)
    whatsapp = f"{mobile.country_code}{phonenumbers.national_significant_number(mobile)}" if mobile else ""
    return _display(valid[0]), whatsapp

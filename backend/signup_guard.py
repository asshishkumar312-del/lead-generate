"""Keeps fake sign-ups out, so the free credits go to real people.

Checks the address without sending anything: known throwaway inboxes, mistyped
providers, domains that cannot receive mail, and the same inbox written in another
way (jo.hn+2@gmail.com is john@gmail.com). Whether the person owns the inbox can
only be proved by Google sign-in (google_auth.py) or an emailed code. REQUIRE_EMAIL_VERIFICATION=1
keeps free credits locked until one of them has.

EMAIL_DNS_CHECK=0 skips the domain lookup (tests, offline work).
"""

from __future__ import annotations

import os
import re

import dns.exception
import dns.resolver
from disposable_email_domains import blocklist

SIGNUPS_PER_DAY = 8  # per connection; mobile networks and offices share one address

_GMAIL = {"gmail.com", "googlemail.com"}
_TYPOS = {
    "gmial.com": "gmail.com", "gmai.com": "gmail.com", "gamil.com": "gmail.com", "gnail.com": "gmail.com",
    "gmail.co": "gmail.com", "gmail.con": "gmail.com", "gmail.cm": "gmail.com", "gmaill.com": "gmail.com",
    "gmail.in": "gmail.com", "yahooo.com": "yahoo.com", "yaho.com": "yahoo.com", "yahoo.con": "yahoo.com",
    "hotmial.com": "hotmail.com", "hotmai.com": "hotmail.com", "hotmail.con": "hotmail.com",
    "outlok.com": "outlook.com", "outlook.con": "outlook.com", "rediffmal.com": "rediffmail.com",
}
_ADDRESS = re.compile(r"[a-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,24}")
THROWAWAY = "Temporary email addresses cannot be used here. Please use your own email address."


_COMMON_PASSWORDS = {
    "password", "password1", "password12", "password123", "passw0rd", "p@ssw0rd", "p@ssword", "12345678", "123456789",
    "1234567890", "87654321", "qwertyui", "qwertyuiop", "qwerty123", "1q2w3e4r", "abcd1234", "abc12345", "iloveyou",
    "india123", "admin123", "welcome1", "welcome123", "letmein1", "sunshine", "princess", "football", "baseball",
}


def password_problem(password: str, email: str) -> str:
    """Why this password is too easy to guess. Empty when it is fine."""
    low = password.lower()
    if len(password) < 8:
        return "Please use at least 8 characters for your password."
    if low in _COMMON_PASSWORDS or len(set(low)) < 4:
        return "This password is too easy to guess. Please choose another one."
    if low in (email.lower(), email.lower().partition("@")[0]):
        return "Please do not use your email address as your password."
    return ""


def same_inbox(email: str) -> str:
    """One form for every spelling that reaches the same inbox."""
    local, _, domain = email.strip().lower().partition("@")
    local = local.split("+", 1)[0] or local
    if domain in _GMAIL:
        return local.replace(".", "") + "@gmail.com"
    return f"{local}@{domain}"


def _is_throwaway(host: str) -> bool:
    parts = host.rstrip(".").lower().split(".")
    return any(".".join(parts[i:]) in blocklist for i in range(len(parts) - 1))


def _domain_problem(domain: str) -> str:
    missing = f"{domain} cannot receive email. Check the part after the @."
    resolver = dns.resolver.Resolver()
    resolver.lifetime = 3.0
    try:
        hosts = [str(r.exchange) for r in resolver.resolve(domain, "MX")]
        if hosts == ["."]:  # the domain says it takes no mail
            return missing
        return THROWAWAY if any(_is_throwaway(h) for h in hosts) else ""
    except dns.resolver.NXDOMAIN:
        return missing
    except dns.resolver.NoAnswer:
        try:
            resolver.resolve(domain, "A")  # mail may go straight to the domain's own address
            return ""
        except (dns.resolver.NXDOMAIN, dns.resolver.NoAnswer):
            return missing
        except dns.exception.DNSException:
            return ""
    except dns.exception.DNSException:
        return ""  # our lookup failed: never turn a real person away for that


def is_throwaway(email: str) -> bool:
    return _is_throwaway(email.strip().lower().partition("@")[2])


def email_problem(email: str) -> str:
    """Why this address cannot open an account, in words for the visitor. Empty when it is fine."""
    email = email.strip().lower()
    local, _, domain = email.partition("@")
    if not _ADDRESS.fullmatch(email) or ".." in email or local.startswith(".") or local.endswith("."):
        return "Please enter a valid email address."
    if domain in _TYPOS:
        return f"Did you mean {local}@{_TYPOS[domain]}? Please check your email address."
    if _is_throwaway(domain):
        return THROWAWAY
    return "" if os.getenv("EMAIL_DNS_CHECK", "1") == "0" else _domain_problem(domain)

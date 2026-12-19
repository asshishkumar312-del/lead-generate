"""Sign in with Google: proves the visitor owns the inbox without sending any email.

The browser goes to Google and comes back to /login/google with a one-time code. The API swaps
that code for the person's details, straight from Google and with our client secret. The browser
also sends the PKCE verifier and nonce it made, so a stolen or planted code is useless.

Off until GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are set.
"""

from __future__ import annotations

import base64
import hmac
import json
import os
import time
from typing import Any

import httpx

TOKEN_URL = "https://oauth2.googleapis.com/token"
_ISSUERS = ("https://accounts.google.com", "accounts.google.com")


class GoogleError(Exception):
    """The message is safe to show to the visitor."""


def client_id() -> str:
    return os.getenv("GOOGLE_CLIENT_ID", "").strip()


def available() -> bool:
    return bool(client_id() and os.getenv("GOOGLE_CLIENT_SECRET", "").strip())


def redirect_uri() -> str:
    """The site's own address is the first allowed origin. Google must have the same address on file."""
    site = os.getenv("ALLOWED_ORIGINS", "http://localhost:3000").split(",")[0].strip().rstrip("/")
    return f"{site}/login/google"


async def _swap(code: str, verifier: str) -> dict[str, Any]:
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            res = await client.post(
                TOKEN_URL,
                data={
                    "grant_type": "authorization_code",
                    "code": code,
                    "code_verifier": verifier,
                    "client_id": client_id(),
                    "client_secret": os.getenv("GOOGLE_CLIENT_SECRET", "").strip(),
                    "redirect_uri": redirect_uri(),
                },
            )
    except httpx.HTTPError as exc:
        raise GoogleError("We could not reach Google. Please try again in a minute.") from exc
    if res.status_code != 200:
        try:
            reason = str(res.json().get("error", ""))[:60]
        except ValueError:
            reason = ""
        print(f"[google] sign-in refused: {res.status_code} {reason}", flush=True)
        raise GoogleError("Google sign-in expired. Please try again.")
    return res.json()


def read_claims(id_token: str, nonce: str) -> dict[str, Any]:
    """Checks who the token is for. Its signature needs no check: it came straight from Google over HTTPS."""
    try:
        part = id_token.split(".")[1]
        claims = json.loads(base64.urlsafe_b64decode(part + "=" * (-len(part) % 4)))
        fresh = int(claims["exp"]) > time.time() - 60
    except (IndexError, KeyError, TypeError, ValueError) as exc:
        raise GoogleError("Google sign-in did not work. Please try again.") from exc
    if (
        claims.get("iss") not in _ISSUERS
        or claims.get("aud") != client_id()
        or not fresh
        or not claims.get("sub")
        or not hmac.compare_digest(str(claims.get("nonce", "")).encode(), nonce.encode())
    ):
        raise GoogleError("Google sign-in did not work. Please try again.")
    if claims.get("email_verified") not in (True, "true") or "@" not in str(claims.get("email", "")):
        raise GoogleError("Google has not confirmed this email address yet. Confirm it with Google first.")
    return claims


async def sign_in(code: str, verifier: str, nonce: str) -> dict[str, str]:
    tokens = await _swap(code, verifier)
    claims = read_claims(str(tokens.get("id_token", "")), nonce)
    email = str(claims["email"]).strip().lower()
    return {"sub": str(claims["sub"]), "email": email, "name": str(claims.get("name") or "").strip() or email.split("@")[0]}

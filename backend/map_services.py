"""Polite, cached access to the free public map services.

Usage policies we must follow:
- Nominatim (nominatim.openstreetmap.org): at most 1 request per second for
  the whole application, an identifying User-Agent, cache results, no bulk or
  systematic downloads. https://operations.osmfoundation.org/policies/nominatim/
- Photon (photon.komoot.io): fair use, no heavy use. We apply 1 per second.
- Overpass (overpass-api.de and mirrors): fair use, about 2 concurrent queries
  per IP and 10,000 a day. We apply 1 query every 2 seconds.

Every call books a time slot in MySQL (storage.reserve_rate_slot), so the API
process and all worker processes together stay inside these limits, and every
answer is cached (storage.cache_get / cache_put). At paid volume, run our own
Nominatim/Overpass mirror or switch to a paid provider; set the base URLs with
the env vars below.
"""

from __future__ import annotations

import asyncio
import hashlib
import json
import os
from typing import Any, Optional

import httpx

from storage import cache_get, cache_put, reserve_rate_slot

NOMINATIM_URL = os.getenv("NOMINATIM_URL", "https://nominatim.openstreetmap.org").rstrip("/")
PHOTON_URL = os.getenv("PHOTON_URL", "https://photon.komoot.io").rstrip("/")

# Seconds between requests, per service, for the whole application.
INTERVALS = {"nominatim": 1.1, "photon": 1.0, "overpass": 2.0}

GEOCODE_TTL = 30 * 24 * 3600
LISTINGS_TTL = int(os.getenv("LISTINGS_CACHE_SECONDS", str(6 * 3600)))

# Longest we will queue behind other requests before giving up on this call.
MAX_WAIT_SECONDS = 20.0

stats = {"cache_hits": 0, "requests": 0, "waited_seconds": 0.0}


def _key(service: str, method: str, url: str, params: Optional[dict], data: Optional[dict]) -> str:
    raw = json.dumps([service, method, url, params or {}, data or {}], sort_keys=True, default=str)
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


async def fetch_json(
    client: httpx.AsyncClient,
    service: str,
    method: str,
    url: str,
    *,
    params: Optional[dict[str, Any]] = None,
    data: Optional[dict[str, Any]] = None,
    timeout: float = 14.0,
    ttl_seconds: int = LISTINGS_TTL,
    expect: str = "any",
) -> Any:
    """Cached, rate-limited JSON request. Returns None on any failure."""
    key = _key(service, method, url, params, data)
    cached = await asyncio.to_thread(cache_get, key)
    if cached is not None:
        stats["cache_hits"] += 1
        return cached

    wait = await asyncio.to_thread(reserve_rate_slot, service, INTERVALS.get(service, 1.0))
    if wait > MAX_WAIT_SECONDS:
        return None
    if wait > 0:
        stats["waited_seconds"] += wait
        await asyncio.sleep(wait)

    stats["requests"] += 1
    try:
        if method == "POST":
            resp = await client.post(url, data=data, timeout=timeout)
        else:
            resp = await client.get(url, params=params, timeout=timeout)
    except httpx.HTTPError:
        return None
    if resp.status_code != 200:
        return None
    try:
        payload = resp.json()
    except ValueError:
        return None
    if expect == "list" and not isinstance(payload, list):
        return None
    if expect == "dict" and not isinstance(payload, dict):
        return None
    # Do not cache empty answers: they are often a temporary failure.
    if payload:
        await asyncio.to_thread(cache_put, key, service, payload, ttl_seconds)
    return payload


async def nominatim_search(client: httpx.AsyncClient, params: dict[str, Any], *, ttl: int = LISTINGS_TTL) -> list:
    data = await fetch_json(
        client,
        "nominatim",
        "GET",
        f"{NOMINATIM_URL}/search",
        params={"format": "jsonv2", **params},
        ttl_seconds=ttl,
        expect="list",
    )
    return data or []


async def photon_search(client: httpx.AsyncClient, params: dict[str, Any]) -> dict:
    data = await fetch_json(client, "photon", "GET", f"{PHOTON_URL}/api/", params=params, timeout=12.0, expect="dict")
    return data or {}


async def overpass_query(client: httpx.AsyncClient, endpoint: str, query: str) -> dict:
    data = await fetch_json(
        client, "overpass", "POST", endpoint, data={"data": query}, timeout=25.0, expect="dict"
    )
    return data or {}

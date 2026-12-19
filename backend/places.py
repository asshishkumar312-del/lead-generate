"""City and area suggestions for the search form.

Cities come from our own copy of GeoNames (geo/cities.tsv.gz, CC BY 4.0): instant,
free, and we may store the result. Areas come from the same list plus Photon.

Google Places (New) Autocomplete is optional. With GOOGLE_PLACES_API_KEY set it
fills the gaps: small towns the list does not know, and neighbourhoods.
Google's terms do not allow storing or exporting its place data, so it is ONLY
used to suggest a name while someone types. Coordinates and businesses always
come from OpenStreetMap, and nothing Google returns is cached or saved here.

Env:  GOOGLE_PLACES_API_KEY     empty = Google is never called
      GOOGLE_PLACES_DAILY_CAP   requests per day, default 300 (about 9,000 a
                                month, under the 10,000 free ones). Also set a
                                quota in Google Cloud: this counter restarts
                                with the API.
"""

from __future__ import annotations

import asyncio
import bisect
import difflib
import gzip
import math
import os
import re
import threading
import unicodedata
from datetime import datetime, timezone
from functools import lru_cache
from pathlib import Path
from typing import Any, NamedTuple, Optional

import httpx

from map_services import photon_search

DATA_FILE = Path(__file__).resolve().parent / "geo" / "cities.tsv.gz"
GOOGLE_URL = "https://places.googleapis.com/v1/places:autocomplete"
USER_AGENT = "ToolyconvertLeads/1.0 (+https://www.toolyconvert.com/contact; public business directory research)"
_SPECIAL = str.maketrans({"ß": "ss", "ø": "o", "ł": "l", "đ": "d", "ı": "i", "æ": "ae", "œ": "oe", "ð": "d", "þ": "th"})


class City(NamedTuple):
    name: str
    country_code: str
    region: str
    lat: float
    lon: float
    population: int
    district: bool


class _Index(NamedTuple):
    places: list[City]
    keys: list[str]  # sorted, parallel to `rows`
    rows: list[tuple[int, bool]]  # (place number, matched its main name)
    countries: dict[str, str]  # code -> name
    codes: dict[str, str]  # normalized name -> code


def normalize(text: str) -> str:
    text = unicodedata.normalize("NFKD", (text or "").lower().translate(_SPECIAL))
    text = "".join(ch for ch in text if not unicodedata.combining(ch))
    return re.sub(r"[\W_]+", " ", text).strip()


_load_lock = threading.Lock()


def _index() -> _Index:
    with _load_lock:  # two first requests must not load it twice
        return _load()


@lru_cache(maxsize=1)
def _load() -> _Index:
    places: list[City] = []
    pairs: list[tuple[str, int, bool]] = []
    countries: dict[str, str] = {}
    with gzip.open(DATA_FILE, "rt", encoding="utf-8") as f:
        for line in f:
            p = line.rstrip("\n").split("\t")
            if p[0] == "#":
                countries[p[1]] = p[2]
                continue
            n = len(places)
            places.append(City(p[0], p[2], p[3], float(p[4]), float(p[5]), int(p[6]), p[7] == "d"))
            pairs.append((normalize(p[0]), n, True))
            pairs.extend((alt, n, False) for alt in p[1].split("|") if alt)
    pairs.sort()
    codes = {normalize(name): code for code, name in countries.items()}
    codes |= {"usa": "US", "uk": "GB", "uae": "AE", "turkiye": "TR", "czech republic": "CZ"}
    return _Index(places, [k for k, _, _ in pairs], [(n, m) for _, n, m in pairs], countries, codes)


def warm_up() -> None:
    _index()


def country_code(country: str) -> str:
    return _index().codes.get(normalize(country), "")


def _as_suggestion(c: City) -> dict[str, Any]:
    country = _index().countries.get(c.country_code, c.country_code)
    detail = ", ".join(x for x in (c.region if c.region != c.name else "", country) if x)
    return {"name": c.name, "detail": detail, "region": c.region, "country": country}


def _prefix_rows(query: str) -> range:
    keys = _index().keys
    return range(bisect.bisect_left(keys, query), bisect.bisect_left(keys, query + "\uffff"))


def search_cities(query: str, country: str = "", limit: int = 6) -> list[dict[str, Any]]:
    """Best matches for what was typed. The chosen country helps, but does not hide a famous city elsewhere."""
    typed, _, rest = query.partition(",")
    q, rest = normalize(typed), normalize(rest)
    if len(q) < 2:
        return []
    idx = _index()
    cc = country_code(country)
    scores: dict[int, float] = {}

    def add(row: int, penalty: float = 0.0) -> None:
        n, main = idx.rows[row]
        c = idx.places[n]
        # Half-typed nicknames only count at home: "muni" is Munich, not a nickname in Chad.
        if c.district or (not main and idx.keys[row] != q and c.country_code != cc and not penalty):
            return
        if rest and rest not in normalize(f"{c.region} {idx.countries.get(c.country_code, '')}"):
            return
        score = math.log10(c.population + 1000) - penalty
        score += 1.2 if cc and c.country_code == cc else 0
        score += 0.5 if idx.keys[row] == q else 0
        score -= 0 if main else 0.3
        if score > scores.get(n, -99):
            scores[n] = score

    for row in _prefix_rows(q):
        add(row)
    if not scores and len(q) >= 4:
        # A typing mistake: compare with names that start with the same letter.
        near = {
            idx.keys[r]
            for r in _prefix_rows(q[0])
            if abs(len(idx.keys[r]) - len(q)) <= 2 and idx.places[idx.rows[r][0]].population >= 20_000
        }
        for match in difflib.get_close_matches(q, near, n=8, cutoff=0.78):
            for row in _prefix_rows(match):
                if idx.keys[row] == match:
                    add(row, penalty=4 * (1 - difflib.SequenceMatcher(None, q, match).ratio()))
    best = sorted(scores, key=lambda n: -scores[n])
    out, seen = [], set()
    for n in best:
        s = _as_suggestion(idx.places[n])
        label = (s["name"], s["detail"])
        if label not in seen:
            seen.add(label)
            out.append(s)
        if len(out) >= limit:
            break
    return out


def find_city(city: str, country: str, region: str = "") -> Optional[City]:
    """The largest city with exactly this name, for when the map server cannot answer."""
    idx, q, cc, reg = _index(), normalize(city), country_code(country), normalize(region)
    hits = [
        idx.places[idx.rows[r][0]]
        for r in _prefix_rows(q)
        if idx.keys[r] == q
    ] if q and cc else []
    hits = [c for c in hits if c.country_code == cc and not c.district and (not reg or normalize(c.region) == reg)]
    return max(hits, key=lambda c: c.population, default=None)


def _km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    x = math.radians(((lon2 - lon1 + 180) % 360) - 180) * math.cos(math.radians((lat1 + lat2) / 2))
    return 6371 * math.hypot(x, math.radians(lat2 - lat1))


def nearest_city(lat: float, lon: float) -> Optional[dict[str, Any]]:
    """The city someone would say they are in: near, but a big city beats a closer suburb."""
    near = [
        (_km(lat, lon, c.lat, c.lon), c)
        for c in _index().places
        if not c.district and abs(c.lat - lat) < 1.2
    ]
    near = [(d, c) for d, c in near if d < 100]
    if not near:
        return None
    _, best = min(near, key=lambda t: (t[0] + 3) / math.sqrt(t[1].population + 1000))
    return _as_suggestion(best)


def _known_areas(query: str, city: City, limit: int) -> list[dict[str, Any]]:
    q = normalize(query)
    hits = [
        c
        for c in _index().places
        if c.country_code == city.country_code
        and (c.district or c.population < city.population / 4)
        and c.name != city.name
        and abs(c.lat - city.lat) < 0.4
        and (not q or any(w.startswith(q) for w in (normalize(c.name), *normalize(c.name).split())))
        and _km(city.lat, city.lon, c.lat, c.lon) < 25
    ]
    hits.sort(key=lambda c: (not c.district, -c.population))
    return [{"name": c.name, "detail": city.name, "region": c.region, "country": ""} for c in hits[:limit]]


# ------------------------------------------------------------------ Google (optional)

_google_lock = threading.Lock()
_google_used = {"day": "", "count": 0}


def google_enabled() -> bool:
    return bool(os.getenv("GOOGLE_PLACES_API_KEY", "").strip())


def _google_allowed() -> bool:
    cap = int(os.getenv("GOOGLE_PLACES_DAILY_CAP", "300") or 0)
    today = datetime.now(timezone.utc).date().isoformat()
    with _google_lock:
        if _google_used["day"] != today:
            _google_used.update(day=today, count=0)
        if _google_used["count"] >= cap:
            return False
        _google_used["count"] += 1
        return True


async def google_suggest(
    client: httpx.AsyncClient, query: str, kind: str, cc: str, near: Optional[City], session: str
) -> list[dict[str, Any]]:
    """Names only. Never cached, logged or saved (Google Maps Platform Terms 3.2.3)."""
    if not google_enabled() or not _google_allowed():
        return []
    body: dict[str, Any] = {
        "input": query,
        "languageCode": "en",
        "includedPrimaryTypes": ["(cities)"] if kind == "city" else ["(regions)"],
    }
    if cc:
        body["includedRegionCodes"] = [cc.lower()]
    if near:
        body["locationRestriction"] = {
            "circle": {"center": {"latitude": near.lat, "longitude": near.lon}, "radius": 30000.0}
        }
    if session:
        body["sessionToken"] = session
    try:
        resp = await client.post(
            GOOGLE_URL,
            json=body,
            headers={
                "X-Goog-Api-Key": os.environ["GOOGLE_PLACES_API_KEY"].strip(),
                "X-Goog-FieldMask": "suggestions.placePrediction.structuredFormat",
            },
            timeout=4.0,
        )
        if resp.status_code != 200:
            print(f"[places] Google answered {resp.status_code}")
            return []
        found = resp.json().get("suggestions") or []
    except (httpx.HTTPError, ValueError) as exc:
        print(f"[places] Google request failed: {type(exc).__name__}")
        return []
    out = []
    for s in found:
        fmt = (s.get("placePrediction") or {}).get("structuredFormat") or {}
        name = (fmt.get("mainText") or {}).get("text") or ""
        if name:
            detail = (fmt.get("secondaryText") or {}).get("text") or ""
            out.append({"name": name, "detail": detail, "region": "", "country": ""})
    return out


async def _photon_areas(client: httpx.AsyncClient, query: str, city: City) -> list[dict[str, Any]]:
    params = {"q": query, "lat": round(city.lat, 2), "lon": round(city.lon, 2), "limit": 8, "lang": "en",
              "layer": ["district", "locality"]}
    try:
        data = await asyncio.wait_for(photon_search(client, params), timeout=4.0)
    except asyncio.TimeoutError:
        return []
    out = []
    for f in data.get("features") or []:
        p = f.get("properties") or {}
        lon, lat = ((f.get("geometry") or {}).get("coordinates") or [None, None])[:2]
        if not p.get("name") or lat is None or _km(city.lat, city.lon, lat, lon) > 30:
            continue
        out.append({"name": p["name"], "detail": p.get("city") or city.name, "region": "", "country": ""})
    # "Indiranagar" first, without "Indiranagar Police Quarters" and "Indiranagar 3rd Stage" below it.
    q = normalize(query)
    out.sort(key=lambda s: (not normalize(s["name"]).startswith(q), len(s["name"])))
    kept: list[dict[str, Any]] = []
    for s in out:
        if not any(normalize(s["name"]).startswith(normalize(k["name"])) for k in kept):
            kept.append(s)
    return kept


async def suggest(
    query: str, kind: str, country: str, city: str = "", region: str = "", session: str = ""
) -> dict[str, Any]:
    """{"suggestions": [...], "source": "list" | "map" | "google"}; the form credits Google when it is the source."""
    cc = country_code(country)
    if kind == "city":
        own = await asyncio.to_thread(search_cities, query, country)
        if own or len(query.strip()) < 3:
            return {"suggestions": own, "source": "list"}
        async with httpx.AsyncClient(trust_env=False) as client:
            found = await google_suggest(client, query, "city", cc, None, session)
        return {"suggestions": [{**s, "country": country} for s in found[:6]], "source": "google" if found else "list"}

    base = await asyncio.to_thread(find_city, city, country, region) or await asyncio.to_thread(find_city, city, country)
    if base is None:
        return {"suggestions": [], "source": "list"}
    own = await asyncio.to_thread(_known_areas, query, base, 6)
    if len(own) >= 3 or len(query.strip()) < 3:
        return {"suggestions": own, "source": "list"}
    async with httpx.AsyncClient(trust_env=False, headers={"User-Agent": USER_AGENT}) as client:
        found = await google_suggest(client, query, "area", cc, base, session)
        if found:  # shown on their own, so the Google credit is accurate
            return {"suggestions": found[:6], "source": "google"}
        more = await _photon_areas(client, query, base)
    names = {normalize(s["name"]) for s in own}
    for s in more:
        if normalize(s["name"]) not in names:
            names.add(normalize(s["name"]))
            own.append(s)
    return {"suggestions": own[:6], "source": "map" if more else "list"}

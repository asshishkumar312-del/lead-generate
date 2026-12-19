"""Small in-process rate limiter for the API (one API process per server).

Buckets (per client IP unless noted):
  login     10 / 10 min   - password guessing
  register   5 / hour     - account farming for free credits
  geocode   30 / min      - each call can hit Nominatim
  suggest  120 / min      - city and area suggestions while typing
  search    12 / hour     - each search is real crawling work
  order     20 / hour     - Razorpay order creation
  deep_scan 60 / hour
nginx should also apply limit_req in production; this is the second layer.
"""

from __future__ import annotations

import os
import threading
import time
from collections import deque

from fastapi import HTTPException

LIMITS: dict[str, tuple[int, int]] = {
    "login": (10, 600),
    "register": (5, 3600),
    "geocode": (30, 60),
    "suggest": (120, 60),  # one per pause in typing
    "search": (12, 3600),
    "watch": (60, 3600),  # create/edit/check-now on Lead Watch
    "order": (20, 3600),
    "deep_scan": (60, 3600),
    "code_ip": (20, 3600),  # emailed codes requested per IP
    "code_email": (5, 3600),  # emailed codes per address (Studio's rule)
    "code_check": (30, 600),  # code guesses per IP (each code also allows only 5)
}

_hits: dict[tuple[str, str], deque[float]] = {}
_lock = threading.Lock()


def check(bucket: str, key: str) -> None:
    """Raises 429 when `key` used `bucket` too often. RATE_LIMITS=0 turns it off (tests)."""
    if os.getenv("RATE_LIMITS", "1") == "0":
        return
    limit, window = LIMITS[bucket]
    now = time.monotonic()
    with _lock:
        q = _hits.setdefault((bucket, key), deque())
        while q and now - q[0] > window:
            q.popleft()
        if len(q) >= limit:
            retry = int(window - (now - q[0])) + 1
            raise HTTPException(
                status_code=429,
                detail=f"Too many requests. Please wait {max(1, retry // 60) if retry >= 60 else retry} "
                f"{'minute(s)' if retry >= 60 else 'second(s)'} and try again.",
                headers={"Retry-After": str(retry)},
            )
        q.append(now)
        if len(_hits) > 50_000:  # keep memory bounded
            for k in list(_hits)[:10_000]:
                _hits.pop(k, None)

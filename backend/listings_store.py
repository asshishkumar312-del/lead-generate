"""Fetches public business listings from Overture Maps for one area at a time.

Overture Maps (https://overturemaps.org) publishes about 100 million places every
month as open files: far too many to copy. Those files are sorted by place and cut
into small blocks, so a search only downloads the few blocks that cover its area,
keeps them in LISTINGS_DIR/listings.db, and the next search there needs no download.

    python listings_store.py release        looks for a new monthly release
    python listings_store.py fetch 12080577 fetches squares (see tile())

The worker starts both as a short separate process, so the memory goes back after.
"""

from __future__ import annotations

import logging
import math
import os
import re
import sqlite3
import subprocess
import sys
import threading
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from contextlib import closing
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

log = logging.getLogger("leads.listings")

LISTINGS_DIR = Path(os.getenv("LISTINGS_DIR") or Path(__file__).resolve().parent / "data" / "listings")
BUCKET = "overturemaps-us-west-2/release"
MIN_CONFIDENCE = 0.5  # below this Overture itself doubts that the place exists
KEEP_DAYS = 30  # then a square is fetched again, from the newest release
MAX_TILES_PER_FETCH = 400
MAX_DB_MB = int(os.getenv("LISTINGS_MAX_MB", "500"))
FETCH_SECONDS = 75
EMAIL = re.compile(r"^[\w.+-]+@[\w-]+(\.[\w-]+)+$")
_fetching = threading.Lock()  # one download at a time is enough for a small server

# Pages that are not the business's own website.
_DIRECTORIES = (
    "facebook.com", "fb.com", "fb.me", "instagram.com", "youtube.com", "youtu.be", "twitter.com", "x.com", "linkedin.com",
    "pinterest.com", "tiktok.com", "t.me", "wa.me", "whatsapp.com", "google.com", "g.co", "g.page", "goo.gl", "bit.ly",
    "linktr.ee", "business.site", "wikipedia.org", "zomato.com", "swiggy.com", "justdial.com", "indiamart.com",
    "tradeindia.com", "sulekha.com", "practo.com", "lybrate.com", "tripadvisor.com", "tripadvisor.in", "booking.com",
    "agoda.com", "makemytrip.com", "goibibo.com", "airbnb.com", "magicbricks.com", "99acres.com", "housing.com",
    "wedmegood.com", "weddingwire.in", "dineout.co.in", "eazydiner.com", "magicpin.in", "urbanpro.com", "foursquare.com",
    "yelp.com", "yellowpages.com", "opentable.com", "doordash.com", "ubereats.com", "grubhub.com", "talabat.com",
    "just-eat.co.uk", "deliveroo.co.uk", "thefork.com", "treatwell.co.uk", "singleinterface.com", "apple.com",
)  # fmt: skip

COLUMNS = [
    "names.primary", "taxonomy.primary", "basic_category", "confidence", "phones", "websites", "emails", "socials",
    "brand.names.primary", "addresses", "bbox.xmin", "bbox.ymin", "operating_status",
]  # fmt: skip


def tile(lat: float, lon: float) -> int:
    """A square of 0.05 degrees, about 5.5 km."""
    return (math.floor(lat * 20) + 1800) * 10000 + math.floor(lon * 20) + 3600


def tiles_around(lat: float, lon: float, radius_km: float) -> list[int]:
    """The squares a circle touches, nearest first."""
    dlat = radius_km / 111.0
    dlon = radius_km / (111.0 * max(math.cos(math.radians(lat)), 0.1))
    found = [
        (y, x)
        for y in range(math.floor((lat - dlat) * 20), math.floor((lat + dlat) * 20) + 1)
        for x in range(math.floor((lon - dlon) * 20), math.floor((lon + dlon) * 20) + 1)
    ]
    found.sort(key=lambda t: (t[0] + 0.5 - lat * 20) ** 2 + (t[1] + 0.5 - lon * 20) ** 2)
    return [(y + 1800) * 10000 + x + 3600 for y, x in found]


def host(url: Any) -> str:
    try:
        return (urlparse(str(url or "")).hostname or "").lower().removeprefix("www.")
    except ValueError:
        return ""


def own_website(url: str) -> str:
    """The address when it can be the business's own site, else ""."""
    url = (url or "").strip()
    if url and not re.match(r"https?://", url, re.I):
        url = f"https://{url}"
    h = host(url)
    if "." not in h:
        return ""
    if h != "sites.google.com" and any(h == d or h.endswith(f".{d}") for d in _DIRECTORIES):
        return ""
    return re.sub(r"[?&#].*$", "", url)  # tracking codes


def connect(write: bool = False) -> sqlite3.Connection | None:
    path = LISTINGS_DIR / "listings.db"
    if not write and not path.is_file():
        return None
    conn = sqlite3.connect(path, timeout=20)
    conn.row_factory = sqlite3.Row
    if write:
        conn.executescript("""
            PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL;
            CREATE TABLE IF NOT EXISTS listings (id INTEGER PRIMARY KEY, tile INTEGER NOT NULL, kind TEXT NOT NULL,
              name TEXT NOT NULL, phone TEXT NOT NULL, email TEXT NOT NULL, website TEXT NOT NULL, facebook TEXT NOT NULL,
              instagram TEXT NOT NULL, address TEXT NOT NULL, area TEXT NOT NULL, postcode TEXT NOT NULL,
              country TEXT NOT NULL, lat REAL NOT NULL, lon REAL NOT NULL, conf INTEGER NOT NULL, brand INTEGER NOT NULL);
            CREATE INDEX IF NOT EXISTS ix_tile_kind ON listings (tile, kind);
            CREATE TABLE IF NOT EXISTS tiles (tile INTEGER PRIMARY KEY, release TEXT NOT NULL, fetched_at INTEGER NOT NULL);
        """)
    return conn


# -- called by the worker ---------------------------------------------------


def _run(*args: str, seconds: int) -> bool:
    try:
        done = subprocess.run(
            [sys.executable, str(Path(__file__).resolve()), *args], timeout=seconds, capture_output=True, text=True
        )
    except subprocess.TimeoutExpired:
        log.warning("listings %s took longer than %ds", args[0], seconds)
        return False
    if done.returncode:
        log.warning("listings %s failed: %s", args[0], done.stderr.strip()[-400:])
    return done.returncode == 0


def check_release() -> None:
    _run("release", seconds=600)


def prepare(lat: float, lon: float, radius_km: float) -> None:
    """Makes sure the area is here. On any problem the search goes on with what we have."""
    if not any(LISTINGS_DIR.glob("index-*.db")):
        return
    wanted = tiles_around(lat, lon, radius_km)
    with _fetching:
        missing = _missing(wanted)
        if missing:
            _run("fetch", *map(str, missing[:MAX_TILES_PER_FETCH]), seconds=FETCH_SECONDS)


def _missing(wanted: list[int]) -> list[int]:
    conn = connect()
    if not conn:
        return wanted
    with closing(conn):
        fresh = time.time() - KEEP_DAYS * 86400
        marks = ",".join("?" * len(wanted))
        have = {r[0] for r in conn.execute(f"SELECT tile FROM tiles WHERE fetched_at > ? AND tile IN ({marks})", [fresh, *wanted])}
    return [t for t in wanted if t not in have]


# -- run in their own process -------------------------------------------------


def _s3():
    from pyarrow import fs

    return fs.S3FileSystem(anonymous=True, region="us-west-2", connect_timeout=10, request_timeout=30)


def build_index() -> str:
    """Notes which block of which file covers which area, for the newest release."""
    from pyarrow import fs
    from pyarrow import parquet as pq

    s3 = _s3()
    found = [f.base_name for f in s3.get_file_info(fs.FileSelector(BUCKET)) if f.type == fs.FileType.Directory]
    release = max((r for r in found if re.fullmatch(r"\d{4}-\d\d-\d\d\.\d+", r)), default="")
    LISTINGS_DIR.mkdir(parents=True, exist_ok=True)
    target = LISTINGS_DIR / f"index-{release}.db"
    if not release or target.exists():
        return release
    footers = LISTINGS_DIR / f"footers-{release}"
    footers.mkdir(exist_ok=True)
    tmp = target.with_suffix(".new")
    tmp.unlink(missing_ok=True)
    with closing(sqlite3.connect(tmp)) as db:
        db.execute("CREATE TABLE blocks (file TEXT, block INTEGER, xmin REAL, xmax REAL, ymin REAL, ymax REAL)")
        for info in s3.get_file_info(fs.FileSelector(f"{BUCKET}/{release}/theme=places/type=place")):
            with s3.open_input_file(info.path) as f:
                meta = pq.read_metadata(f)
            meta.write_metadata_file(str(footers / info.base_name))
            col = {meta.row_group(0).column(i).path_in_schema: i for i in range(meta.num_columns)}
            for b in range(meta.num_row_groups):
                g = meta.row_group(b)
                s = {k: g.column(col[f"bbox.{k}"]).statistics for k in ("xmin", "xmax", "ymin", "ymax")}
                row = (info.base_name, b, s["xmin"].min, s["xmax"].max, s["ymin"].min, s["ymax"].max)
                db.execute("INSERT INTO blocks VALUES (?,?,?,?,?,?)", row)
        db.commit()
    os.replace(tmp, target)
    for old in LISTINGS_DIR.glob("index-*.db"):
        if old != target:
            old.unlink()
    for folder in LISTINGS_DIR.glob("footers-*"):
        if folder != footers:
            for f in folder.iterdir():
                f.unlink()
            folder.rmdir()
    return release


def _first(values: Any, good=bool) -> str:
    return next((v.strip() for v in values or [] if v and good(v.strip())), "")


def _row(p: dict[str, Any]) -> tuple | None:
    name = " ".join(((p["names"] or {}).get("primary") or "").split())
    phone = _first(p["phones"])
    email = _first(p["emails"], lambda e: bool(EMAIL.match(e))).lower()
    if not name or not (phone or email) or (p["confidence"] or 0) < MIN_CONFIDENCE:
        return None
    if (p["operating_status"] or "open") != "open":
        return None
    lat, lon = p["bbox"]["ymin"], p["bbox"]["xmin"]
    links = [x or "" for x in [*(p["websites"] or []), *(p["socials"] or [])]]
    addr = (p["addresses"] or [None])[0] or {}
    brand = ((p["brand"] or {}).get("names") or {}).get("primary")
    return (
        tile(lat, lon),
        (p["taxonomy"] or {}).get("primary") or p["basic_category"] or "",
        name[:200],
        phone[:60],
        email[:255],
        _first([own_website(x) for x in p["websites"] or []])[:500],
        _first(links, lambda u: "facebook.com/" in u)[:500],
        _first(links, lambda u: "instagram.com/" in u)[:500],
        (addr.get("freeform") or "")[:300],
        (addr.get("locality") or "")[:120],
        (addr.get("postcode") or "")[:16],
        (addr.get("country") or "")[:2],
        round(lat, 6),
        round(lon, 6),
        round(p["confidence"] * 100),
        int(bool(brand)),
    )


def fetch(tiles: list[int]) -> int:
    from pyarrow import parquet as pq

    index = max(LISTINGS_DIR.glob("index-*.db"))
    release = index.stem.removeprefix("index-")
    wanted = set(tiles)
    blocks: dict[str, set[int]] = {}
    with closing(sqlite3.connect(index)) as db:
        for t in tiles:
            y, x = (t // 10000 - 1800) / 20, (t % 10000 - 3600) / 20
            sql = "SELECT file, block FROM blocks WHERE xmax >= ? AND xmin < ? AND ymax >= ? AND ymin < ?"
            for f, b in db.execute(sql, (x, x + 0.05, y, y + 0.05)):
                blocks.setdefault(f, set()).add(b)
    s3 = _s3()
    meta = {f: pq.read_metadata(LISTINGS_DIR / f"footers-{release}" / f) for f in blocks}

    def read(f: str, b: int, tries: int = 3) -> list[tuple]:
        try:
            return read_block(f, b)
        except OSError:
            if tries == 1:
                raise
            time.sleep(1)
            return read(f, b, tries - 1)

    def read_block(f: str, b: int) -> list[tuple]:
        with s3.open_input_file(f"{BUCKET}/{release}/theme=places/type=place/{f}") as remote:
            file = pq.ParquetFile(remote, metadata=meta[f], pre_buffer=True)
            table = file.read_row_group(b, columns=COLUMNS, use_threads=False)
        return [r for part in table.to_batches(2000) for r in map(_row, part.to_pylist()) if r and r[0] in wanted]

    # Mostly waiting for the network, so several at a time.
    count = 0
    with ThreadPoolExecutor(8) as pool, closing(connect(write=True)) as conn, conn:
        marks = ",".join("?" * len(tiles))
        conn.execute(f"DELETE FROM listings WHERE tile IN ({marks})", tiles)
        for job in as_completed([pool.submit(read, f, b) for f in blocks for b in blocks[f]]):
            rows = job.result()
            conn.executemany(f"INSERT INTO listings VALUES (NULL,{','.join('?' * 16)})", rows)
            count += len(rows)
        conn.executemany("INSERT OR REPLACE INTO tiles VALUES (?,?,?)", [(t, release, int(time.time())) for t in tiles])
    print(f"{count} listings from {sum(map(len, blocks.values()))} blocks")
    return count


def _make_room(keep: set[int]) -> None:
    """Drops the squares fetched longest ago when the file grows past its limit."""
    with closing(connect(write=True)) as conn:
        size = conn.execute("PRAGMA page_size").fetchone()[0]
        pages = lambda: conn.execute("PRAGMA page_count").fetchone()[0] - conn.execute("PRAGMA freelist_count").fetchone()[0]  # noqa: E731
        if pages() * size < MAX_DB_MB * 1e6:
            return
        for (t,) in conn.execute("SELECT tile FROM tiles ORDER BY fetched_at").fetchall():
            if t in keep:
                continue
            with conn:
                conn.execute("DELETE FROM listings WHERE tile = ?", (t,))
                conn.execute("DELETE FROM tiles WHERE tile = ?", (t,))
            if pages() * size < MAX_DB_MB * 0.8e6:
                return


if __name__ == "__main__":
    try:
        if sys.argv[1] == "release":
            print(build_index())
        else:
            squares = [int(x) for x in sys.argv[2:]]
            # Nearest first and saved in parts: when the time runs out, the middle is there.
            for i in range(0, len(squares), 25):
                fetch(squares[i : i + 25])
            _make_room(set(squares))
    finally:
        from pyarrow.fs import finalize_s3

        finalize_s3()

"""Rebuilds geo/cities.tsv.gz from GeoNames (https://www.geonames.org, CC BY 4.0).

    python tools/build_cities.py <folder>

The folder needs cities5000.zip, admin1CodesASCII.txt and countryInfo.txt from
https://download.geonames.org/export/dump/ . Run it once or twice a year.
Columns: name, other names (|), country code, region, lat, lon, population, kind
(kind: c = town or city, d = district of a city).
"""

from __future__ import annotations

import gzip
import sys
import zipfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from places import DATA_FILE, normalize  # noqa: E402

SKIP = {"PPLH", "PPLQ", "PPLW", "PPLCH"}  # historical, abandoned, destroyed places
MACRONS = "āīūēōṭḍṇṣḷṛḥṅṉṟẕḏṯ"
COUNTRY_NAMES = {"TR": "Turkey", "CI": "Ivory Coast"}


def latin(name: str) -> bool:
    return 2 < len(name) <= 32 and all(ord(ch) < 0x250 or 0x1E00 <= ord(ch) < 0x1F00 for ch in name)


def main(folder: str) -> None:
    src = Path(folder)
    regions = {}
    for line in (src / "admin1CodesASCII.txt").read_text(encoding="utf-8").splitlines():
        code, name, *_ = line.split("\t")
        regions[code] = name
    countries = []
    for line in (src / "countryInfo.txt").read_text(encoding="utf-8").splitlines():
        if line and not line.startswith("#"):
            p = line.split("\t")
            countries.append((p[0], COUNTRY_NAMES.get(p[0], p[4])))

    rows = []
    text = zipfile.ZipFile(src / "cities5000.zip").read("cities5000.txt").decode("utf-8")
    for line in text.splitlines():
        p = line.split("\t")
        name, ascii_name, others, lat, lon, code, cc, admin1, pop = (
            p[1], p[2], p[3], p[4], p[5], p[7], p[8], p[10], int(p[14] or 0),
        )
        if code in SKIP:
            continue
        if any(ch in MACRONS for ch in name.lower()):  # "Punalūr" is written Punalur on signs and maps
            name = ascii_name
        main_key = normalize(name)
        seen, alts = {main_key}, []
        for alt in [ascii_name, *(others.split(",") if pop >= 100_000 else [])]:
            key = normalize(alt)
            if latin(alt) and key and key not in seen and "|" not in alt:
                seen.add(key)
                alts.append(key)
        rows.append(
            [name, "|".join(alts), cc, regions.get(f"{cc}.{admin1}", ""), f"{float(lat):.4f}", f"{float(lon):.4f}",
             str(pop), "d" if code == "PPLX" else "c"]
        )
    rows.sort(key=lambda r: -int(r[6]))
    DATA_FILE.parent.mkdir(exist_ok=True)
    with open(DATA_FILE, "wb") as raw, gzip.GzipFile(fileobj=raw, mode="wb", compresslevel=9, mtime=0) as f:
        for cc, name in sorted(countries):
            f.write(f"#\t{cc}\t{name}\n".encode("utf-8"))
        for r in rows:
            f.write(("\t".join(r) + "\n").encode("utf-8"))
    print(len(rows), "places,", DATA_FILE.stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main(sys.argv[1])

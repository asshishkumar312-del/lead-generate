import time
from contextlib import closing

import pytest

import crawler
import listings
import listings_store as store


def test_only_the_businesses_own_site_counts_as_a_website():
    assert store.own_website("http://www.zomato.com/delhi/x") == ""
    assert store.own_website("https://m.facebook.com/x") == ""
    assert store.own_website("dental.example.com/?utm_source=gbp") == "https://dental.example.com/"
    assert store.own_website("https://sites.google.com/view/x") == "https://sites.google.com/view/x"
    assert store.own_website("not a site") == ""


def test_squares_cover_the_circle_everywhere():
    for lat, lon in ((28.61, 77.2), (-33.87, 151.2), (30.27, -97.74), (64.1, -21.9)):
        tiles = store.tiles_around(lat, lon, 6)
        assert store.tile(lat, lon) in tiles and store.tile(lat + 0.05, lon - 0.05) in tiles
        assert len(tiles) <= 40


def test_every_type_we_offer_is_spelled_like_the_search_spells_it():
    ours = set(crawler.KEYWORD_TAGS) | {c["id"] for c in crawler.CATEGORY_CATALOG}
    assert set(listings.KINDS) <= ours and set(listings.NAME_WORDS) <= ours


@pytest.fixture
def area(tmp_path, monkeypatch):
    monkeypatch.setattr(store, "LISTINGS_DIR", tmp_path)

    def add(kind, name, phone="", email="", website="", lat=28.61, lon=77.2, brand=0, country="IN"):
        with closing(store.connect(write=True)) as db, db:
            db.execute(
                "INSERT INTO listings VALUES (NULL,?,?,?,?,?,?,'','','','','',?,?,?,90,?)",
                (store.tile(lat, lon), kind, name, phone, email, website, country, lat, lon, brand),
            )

    return add


def names(rows):
    return [r["name"] for r in rows]


def test_finds_the_kind_inside_the_circle_with_chains_last(area):
    area("dental_clinic", "Chain Dental", "+911100000001", "a@chain.example.com", brand=1)
    area("dental_clinic", "Phone Dental", "+911100000002")
    area("dental_clinic", "Mail Dental", "+911100000003", "b@mail.example.com")
    area("dental_clinic", "Far Dental", "+911100000004", lat=28.75)
    area("dental_clinic", "Other Country Dental", "+9771000005", country="NP")
    area("hotel", "Dentist Hotel", "+911100000006")
    assert names(listings.find("dentist", 28.61, 77.2, 6, "IN")) == ["Mail Dental", "Phone Dental", "Chain Dental"]


def test_small_trades_are_also_found_by_name_but_not_a_temple(area):
    area("home_service", "Ravi Plumbing Works", "+911100000001")
    area("hindu_place_of_worship", "Plumbing Colony Temple", "+911100000002")
    area("tutoring_service", "Bright Minds", "+911100000003")
    assert names(listings.find("plumber", 28.61, 77.2, 6)) == ["Ravi Plumbing Works"]
    assert names(listings.find("tutor", 28.61, 77.2, 6)) == ["Bright Minds"]


def test_no_listings_file_means_no_results(tmp_path, monkeypatch):
    monkeypatch.setattr(store, "LISTINGS_DIR", tmp_path)
    assert listings.find("dentist", 1, 1, 6) == []
    store.prepare(1, 1, 6)  # no index yet: nothing to do, and no error


def lead(name, **kw):
    return {"business_name": name, "phone": "", "email": "", "website": "", "lat": 28.61, "lon": 77.2, **kw}


def test_the_same_business_from_two_sources_is_one_lead():
    a = [lead("Smile Dental", phone="011 2345 6789"), lead("City Dental")]
    b = [
        lead("Smile Dental Care", phone="+91 11 2345 6789", email="hi@smile.example.com"),
        lead("City Dental", website="https://city.example.com"),
        lead("City Dental", lat=28.70, phone="+911199999999"),
    ]
    out = listings.merge(a, b)
    assert [x["business_name"] for x in out] == ["Smile Dental", "City Dental", "City Dental"]
    assert out[0]["email"] == "hi@smile.example.com" and out[1]["website"] == "https://city.example.com"


def test_businesses_that_asked_to_be_left_out(tmp_path, monkeypatch):
    monkeypatch.setattr(store, "LISTINGS_DIR", tmp_path)
    (tmp_path / "removed.txt").write_text("# asked by email\n+91 98100 00000\nx@gone.example.com\nwww.left.example.com\n")
    rows = [
        lead("A", phone="098100 00000"),
        lead("B", email="X@gone.example.com"),
        lead("C", website="https://left.example.com/a"),
        lead("D", phone="+919810000001"),
    ]
    assert [x["business_name"] for x in listings.drop_removed(rows)] == ["D"]


def test_old_squares_are_dropped_when_the_file_is_full(area, monkeypatch):
    area("cafe", "Old", "+911100000001")
    area("cafe", "New", "+911100000002", lat=30.0)
    old, new = store.tile(28.61, 77.2), store.tile(30.0, 77.2)
    with closing(store.connect(write=True)) as db, db:
        db.executemany("INSERT INTO tiles VALUES (?,'r',?)", [(old, 1), (new, int(time.time()))])
    assert store._missing([old, new]) == [old]
    monkeypatch.setattr(store, "MAX_DB_MB", 0)
    store._make_room({new})
    with closing(store.connect()) as db:
        assert [r[0] for r in db.execute("SELECT name FROM listings")] == ["New"]

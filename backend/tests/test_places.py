import asyncio

import httpx
import pytest

import crawler
import places


def names(query, country):
    return [s["name"] for s in places.search_cities(query, country)]


def test_city_search_prefix_accents_and_old_names():
    assert names("bangalore", "India")[0] == "Bengaluru"
    assert names("munch", "Germany")[0] == "Munich"
    assert "Pune" in names("pun", "India")
    assert names("paris", "United States")[0] == "Paris"
    assert names("x", "India") == []


def test_typing_mistakes_still_find_the_city():
    assert names("Mumbay", "India")[0] == "Mumbai"
    assert names("ahmadbad", "India")[0] == "Ahmedabad"


def test_region_tells_two_cities_apart():
    hit = places.search_cities("springfield, ill", "United States")
    assert [h["region"] for h in hit] == ["Illinois"]
    assert places.find_city("Springfield", "United States", "Illinois").lat == pytest.approx(39.8, abs=0.2)
    assert places.find_city("Nowhereville", "United States") is None


def test_nearest_city_prefers_the_city_people_name():
    assert places.nearest_city(51.51, -0.13)["name"] == "London"
    assert places.nearest_city(18.55, 73.9)["name"] == "Pune"
    assert places.nearest_city(0.0, -30.0) is None  # open sea


def _google(monkeypatch, handler, cap="5"):
    monkeypatch.setenv("GOOGLE_PLACES_API_KEY", "test-key")
    monkeypatch.setenv("GOOGLE_PLACES_DAILY_CAP", cap)
    places._google_used.update(day="", count=0)

    async def call():
        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
            return await places.google_suggest(client, "koreg", "area", "IN", places.find_city("Pune", "India"), "s1")

    return call


def test_google_request_and_answer(monkeypatch):
    seen = {}

    def handler(request):
        seen["key"] = request.headers["X-Goog-Api-Key"]
        seen["body"] = request.read().decode()
        place = {"structuredFormat": {"mainText": {"text": "Koregaon Park"}, "secondaryText": {"text": "Pune"}}}
        return httpx.Response(200, json={"suggestions": [{"placePrediction": place}, {"queryPrediction": {}}]})

    out = asyncio.run(_google(monkeypatch, handler)())
    assert out == [{"name": "Koregaon Park", "detail": "Pune", "region": "", "country": ""}]
    assert seen["key"] == "test-key" and '"(regions)"' in seen["body"]


def test_google_stops_at_the_daily_cap_and_survives_errors(monkeypatch):
    calls = []

    def handler(request):
        calls.append(1)
        return httpx.Response(403, json={"error": {}})

    call = _google(monkeypatch, handler, cap="2")
    assert [asyncio.run(call()) for _ in range(4)] == [[], [], [], []]
    assert len(calls) == 2


def test_google_is_never_called_without_a_key(monkeypatch):
    monkeypatch.delenv("GOOGLE_PLACES_API_KEY", raising=False)
    assert asyncio.run(places.google_suggest(None, "pune", "city", "IN", None, "")) == []


def test_chains_and_excluded_words():
    shop = lambda n, **t: {"tags": {"name": n, **t}}  # noqa: E731
    found = crawler.chain_names([shop("Costa", brand="Costa"), shop("Joe's"), *[shop("Copy Cafe")] * 3])
    assert found == {"costa", "copy cafe"}
    assert crawler.excluded("Grand Hotel Pune", "hospital, hotel")
    assert not crawler.excluded("Hotelier Supplies", "hotel")
    assert not crawler.excluded("Anything", " , ")


def test_every_offered_trade_is_understood():
    for name in crawler.trade_names():
        assert crawler.keyword_stem(name) in crawler.KEYWORD_TAGS, name


def test_chains_are_dropped_when_the_source_has_no_brand_labels():
    lead = lambda n, w="": {"business_name": n, "website": w}  # noqa: E731
    leads = [
        lead("Greggs", "https://www.greggs.com/shops/leeds/primark/6167"),
        *[lead(f"Big Bread {i}", "https://bigbread.com") for i in range(3)],
        *[lead("Same Name")] * 3,
        *[lead(f"Baker {i}", "https://facebook.com/baker") for i in range(3)],
        lead("Leeds Bread", "https://leedsbread.coop/shop"),
    ]
    assert [x["business_name"] for x in crawler.drop_chains(leads)] == ["Baker 0", "Baker 1", "Baker 2", "Leeds Bread"]

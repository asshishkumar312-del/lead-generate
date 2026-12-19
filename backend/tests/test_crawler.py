import crawler


def test_pub_with_a_trade_name_is_not_a_plumber():
    assert crawler.is_name_only_match("Plumbers", ["pub"])
    assert crawler.is_name_only_match("plumber", ["Fast Food"])


def test_real_matches_and_free_words_are_kept():
    assert not crawler.is_name_only_match("plumbers", ["", "", ""])
    assert not crawler.is_name_only_match("dentists", ["dentist"])
    assert not crawler.is_name_only_match("biryani", ["restaurant"])
    assert not crawler.is_name_only_match("", ["pub"])


def test_failed_map_server_goes_last_then_returns():
    first = crawler.OVERPASS_ENDPOINTS[0]
    crawler._endpoint_failed_at[first] = 1000.0
    try:
        assert crawler.endpoints_by_health(1001.0)[-1] == first
        assert len(crawler.endpoints_by_health(1001.0)) == len(crawler.OVERPASS_ENDPOINTS)
        assert crawler.endpoints_by_health(2000.0)[0] == first
    finally:
        crawler._endpoint_failed_at.clear()


def test_a_slow_map_server_does_not_hold_up_the_search(monkeypatch):
    import asyncio

    import crawler

    servers = iter(["slow", "broken", "good"])
    behaviour: dict[str, str] = {}

    async def fake(_client, endpoint, _query):
        kind = behaviour.setdefault(endpoint, next(servers, "good"))
        if kind == "slow":
            await asyncio.sleep(30)
        if kind == "broken":
            raise RuntimeError("502")
        return {"elements": [{"tags": {"name": "Found"}}]}

    monkeypatch.setattr(crawler, "overpass_query", fake)
    monkeypatch.setattr(crawler, "update_run_progress", lambda *a, **k: None)
    monkeypatch.setattr(crawler, "MAP_PATIENCE_SECONDS", 0.05)
    monkeypatch.setattr(crawler, "_endpoint_failed_at", {})
    out = asyncio.run(asyncio.wait_for(crawler._query_overpass(None, "run", "q"), timeout=5))
    assert out[0]["tags"]["name"] == "Found"
    slow = next(e for e, k in behaviour.items() if k == "slow")
    assert slow in crawler._endpoint_failed_at


def test_backup_search_asks_for_the_kind_of_place():
    from crawler import CATEGORY_CATALOG, KEYWORD_TAGS, category_phrases

    assert category_phrases("custom", "Coffee shops") == ["[amenity=cafe]", "[shop=coffee]"]
    assert "[amenity=kindergarten]" in category_phrases("custom", "daycare")
    assert category_phrases("custom", "unicorn trainers") == []
    missing = [c["id"] for c in CATEGORY_CATALOG if c["id"] != "custom" and not category_phrases(c["id"], "")]
    missing += [k for k in KEYWORD_TAGS if not category_phrases("custom", k)]
    assert missing == []

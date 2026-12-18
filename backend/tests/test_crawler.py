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

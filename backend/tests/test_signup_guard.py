import dns.resolver
import pytest

import signup_guard as guard


@pytest.mark.parametrize("email", ["a@mailinator.com", "a@x.yopmail.com", "A@Guerrillamail.com"])
def test_throwaway_inboxes_are_refused(email):
    assert guard.email_problem(email) == guard.THROWAWAY


def test_typing_mistakes_get_a_hint():
    assert "jo@gmail.com" in guard.email_problem("jo@gmial.com")
    for bad in ("jo@", "jo@x", "a b@gmail.com", "jo..e@gmail.com", ".jo@gmail.com"):
        assert "valid" in guard.email_problem(bad)


def test_every_spelling_of_an_inbox_is_one():
    assert guard.same_inbox("Jo.Hn+free@googlemail.com") == "john@gmail.com"
    assert guard.same_inbox("jo.hn+x@firm.com") == "jo.hn@firm.com"


def _dns(monkeypatch, error):
    def resolve(self, name, kind):
        raise error

    monkeypatch.setenv("EMAIL_DNS_CHECK", "1")
    monkeypatch.setattr(dns.resolver.Resolver, "resolve", resolve)


def test_unknown_domain_is_refused_but_a_dns_outage_is_not(monkeypatch):
    _dns(monkeypatch, dns.resolver.NXDOMAIN())
    assert "cannot receive email" in guard.email_problem("jo@firm.com")
    _dns(monkeypatch, dns.resolver.LifetimeTimeout(timeout=3, errors=[]))
    assert guard.email_problem("jo@firm.com") == ""

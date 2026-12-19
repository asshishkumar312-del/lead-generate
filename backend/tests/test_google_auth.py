import base64
import json
import time

import pytest

import google_auth as google

NONCE = "n" * 43


def _token(**changes):
    claims = {"iss": "https://accounts.google.com", "aud": "client-1", "exp": time.time() + 600, "sub": "42",
              "nonce": NONCE, "email": "jo@gmail.com", "email_verified": True} | changes
    body = base64.urlsafe_b64encode(json.dumps(claims).encode()).rstrip(b"=").decode()
    return f"h.{body}.s"


@pytest.fixture(autouse=True)
def _client(monkeypatch):
    monkeypatch.setenv("GOOGLE_CLIENT_ID", "client-1")
    monkeypatch.setenv("GOOGLE_CLIENT_SECRET", "test-only")


def test_a_good_token_is_read():
    assert google.read_claims(_token(), NONCE)["email"] == "jo@gmail.com"


@pytest.mark.parametrize("changes", [
    {"aud": "another-site"}, {"iss": "https://evil.example"}, {"exp": time.time() - 900}, {"nonce": "x" * 43},
    {"email_verified": False}, {"email": ""}, {"sub": ""},
])
def test_wrong_tokens_are_refused(changes):
    with pytest.raises(google.GoogleError):
        google.read_claims(_token(**changes), NONCE)


@pytest.mark.parametrize("raw", ["", "a.b", "a.!!!.c", "only-one-part"])
def test_broken_tokens_are_refused(raw):
    with pytest.raises(google.GoogleError):
        google.read_claims(raw, NONCE)


def test_off_until_both_settings_exist(monkeypatch):
    assert google.available()
    monkeypatch.setenv("GOOGLE_CLIENT_SECRET", "")
    assert not google.available()


def test_google_sends_people_back_to_the_main_address(monkeypatch):
    monkeypatch.setenv("ALLOWED_ORIGINS", "https://leads.example.com/,https://other.example.com")
    assert google.redirect_uri() == "https://leads.example.com/login/google"

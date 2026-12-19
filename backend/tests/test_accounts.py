import hashlib

import pytest

import auth
import signup_guard as guard


def test_new_hashes_verify_and_old_ones_still_work():
    new = auth.hash_password("correct horse")
    assert auth.verify_password("correct horse", new) and not auth.verify_password("wrong", new)
    assert not auth.needs_rehash(new)
    old = "pbkdf2_sha256$salt$" + hashlib.pbkdf2_hmac("sha256", b"correct horse", b"salt", 120_000).hex()
    assert auth.verify_password("correct horse", old) and not auth.verify_password("wrong", old)
    assert auth.needs_rehash(old)


def test_production_refuses_to_start_without_a_secret(monkeypatch):
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.delenv("AUTH_SECRET", raising=False)
    with pytest.raises(RuntimeError):
        auth.create_access_token("u1", "a@b.com")


def test_changed_tokens_are_refused():
    token = auth.create_access_token("u1", "a@b.com")
    assert auth.decode_access_token(token)["sub"] == "u1"
    body, sig = token.split(".")
    assert auth.decode_access_token(f"{body}x.{sig}") is None
    assert auth.decode_access_token(auth.create_access_token("u1", "a@b.com", ttl_seconds=-5)) is None


@pytest.mark.parametrize("password", ["short1", "Password123", "11111111", "jo.smith@firm.com"])
def test_easy_passwords_are_refused(password):
    assert guard.password_problem(password, "jo.smith@firm.com")


def test_a_normal_password_is_fine():
    assert guard.password_problem("blue-kettle-42", "jo@firm.com") == ""

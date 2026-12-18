"""SSRF guard tests. Run: .venv/Scripts/python -m pytest tests -q

Network tests use public names that resolve to private addresses
(nip.io / sslip.io style wildcard DNS) and a public redirector; they are
skipped when there is no internet connection.
"""

from __future__ import annotations

import asyncio
import socket

import pytest

from safe_http import address_block_reason, fetch_html, make_safe_client, url_block_reason

UA = "ToolyconvertLeads-test/1.0"


@pytest.mark.parametrize(
    "address",
    [
        "127.0.0.1",
        "10.1.2.3",
        "172.16.0.5",
        "192.168.1.1",
        "169.254.169.254",
        "100.64.0.1",
        "0.0.0.0",
        "224.0.0.1",
        "255.255.255.255",
        "::1",
        "fe80::1",
        "fc00::1",
        "::ffff:127.0.0.1",
        "64:ff9b::7f00:1",
        "2002:7f00:1::",
    ],
)
def test_private_addresses_blocked(address: str) -> None:
    assert address_block_reason(address) is not None


@pytest.mark.parametrize("address", ["93.184.215.14", "8.8.8.8", "2606:4700:4700::1111"])
def test_public_addresses_allowed(address: str) -> None:
    assert address_block_reason(address) is None


def test_own_server_ip_blocked(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("CRAWLER_DENY_IPS", "200.97.166.50")
    assert address_block_reason("200.97.166.50") is not None


@pytest.mark.parametrize(
    "url",
    [
        "http://localhost/",
        "http://printer.local/",
        "http://metadata.google.internal/",
        "http://127.0.0.1/",
        "http://[::1]/",
        "http://169.254.169.254/latest/meta-data/",
        "https://example.com:8443/",
        "http://user:pass@example.com/",
        "ftp://example.com/",
        "file:///etc/passwd",
        "http://intranet/",
    ],
)
def test_bad_urls_blocked(url: str) -> None:
    assert url_block_reason(url) is not None


def _online() -> bool:
    try:
        socket.getaddrinfo("www.toolyconvert.com", 443)
        return True
    except OSError:
        return False


online = pytest.mark.skipif(not _online(), reason="no internet")


def _fetch(url: str):
    async def go():
        async with make_safe_client(user_agent=UA) as client:
            return await fetch_html(client, url, timeout=10)

    return asyncio.run(go())


@online
@pytest.mark.parametrize(
    "url",
    [
        "http://127.0.0.1.nip.io/",  # public DNS name -> 127.0.0.1
        "http://169.254.169.254.nip.io/",  # -> cloud metadata
        "http://10.0.0.1.sslip.io/",  # -> private network
        "http://0x7f.1/",  # legacy form of 127.0.0.1
        "http://2130706433/",  # decimal form of 127.0.0.1
    ],
)
def test_names_resolving_private_are_blocked(url: str) -> None:
    assert _fetch(url) is None


def test_redirect_hop_to_private_is_blocked(monkeypatch: pytest.MonkeyPatch) -> None:
    """A page that redirects to the cloud-metadata address must not be followed.

    A local server plays the "public" site: for this test only, 127.0.0.1 and
    its port are allowed. The redirect target must still be refused.
    """
    import threading
    from http.server import BaseHTTPRequestHandler, HTTPServer

    import safe_http

    hits: list[str] = []

    class Redirect(BaseHTTPRequestHandler):
        def do_GET(self):  # noqa: N802
            hits.append(self.path)
            target = "http://169.254.169.254/latest/meta-data/" if self.path == "/meta" else "http://127.0.0.2.nip.io/"
            self.send_response(302)
            self.send_header("Location", target)
            self.end_headers()

        def log_message(self, *args):
            pass

    server = HTTPServer(("127.0.0.1", 0), Redirect)
    port = server.server_address[1]
    threading.Thread(target=server.serve_forever, daemon=True).start()
    real = safe_http.address_block_reason
    monkeypatch.setattr(safe_http, "ALLOWED_PORTS", {80, 443, port})
    monkeypatch.setattr(safe_http, "address_block_reason", lambda a: None if a == "127.0.0.1" else real(a))
    original_check = safe_http.url_block_reason
    monkeypatch.setattr(
        safe_http,
        "url_block_reason",
        lambda u: None if str(u).startswith(f"http://127.0.0.1:{port}/") else original_check(u),
    )

    async def go(path: str):
        async with safe_http.make_safe_client(user_agent=UA) as client:
            try:
                await client.get(f"http://127.0.0.1:{port}{path}", timeout=5)
                return "followed"
            except Exception as exc:  # noqa: BLE001
                return type(exc).__name__

    try:
        assert asyncio.run(go("/meta")) == "BlockedDestination"
        if _online():
            assert asyncio.run(go("/rebind")) in ("ConnectError", "BlockedDestination")
        assert hits  # the first (allowed) hop really happened
    finally:
        server.shutdown()


@online
def test_public_site_still_works() -> None:
    page = _fetch("https://www.toolyconvert.com/")
    assert page is not None and "<html" in page[1].lower()

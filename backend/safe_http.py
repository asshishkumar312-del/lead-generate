"""SSRF-safe HTTP for everything the crawler fetches from the open internet.

Business websites come from OpenStreetMap, which anyone can edit, so a listing
could point at http://127.0.0.1:4101, the cloud metadata address or our own
VPS. The rules are the same as Toolyconvert Studio's scanner
(packages/scanner/src/net):

- Only http/https on ports 80 and 443, no credentials in the URL, no internal
  host names (localhost, *.local, *.internal, ...).
- Default deny: every address the host resolves to must be ordinary global
  unicast; private, loopback, link-local (incl. 169.254.169.254), CGNAT,
  multicast, reserved, documentation and IPv6 translation ranges are refused,
  and so are the addresses in CRAWLER_DENY_IPS (the VPS's own public IP).
- The check runs inside the connection itself: the address we check is the
  address we connect to (no second DNS lookup), so DNS rebinding cannot slip
  a private address in between. This also applies to every redirect hop.
- Bodies are streamed and cut off at a size limit; proxies from the
  environment are ignored.
"""

from __future__ import annotations

import asyncio
import ipaddress
import os
import socket
from typing import Any, Iterable, Optional
from urllib.parse import urlsplit

import httpcore
import httpx

ALLOWED_PORTS = {80, 443}
MAX_REDIRECTS = 5
DEFAULT_MAX_BYTES = 2_000_000

BLOCKED_HOST_SUFFIXES = (
    "localhost",
    "local",
    "internal",
    "intranet",
    "lan",
    "home",
    "corp",
    "private",
    "home.arpa",
    "localdomain",
    "test",
    "invalid",
    "example",
    "onion",
)

_DENY_V4 = [
    ipaddress.ip_network(n)
    for n in (
        "0.0.0.0/8",
        "10.0.0.0/8",
        "100.64.0.0/10",
        "127.0.0.0/8",
        "169.254.0.0/16",
        "172.16.0.0/12",
        "192.0.0.0/24",
        "192.0.2.0/24",
        "192.88.99.0/24",
        "192.168.0.0/16",
        "198.18.0.0/15",
        "198.51.100.0/24",
        "203.0.113.0/24",
        "224.0.0.0/4",
        "240.0.0.0/4",
    )
]
_DENY_V6 = [
    ipaddress.ip_network(n)
    for n in (
        "::/128",
        "::1/128",
        "::ffff:0:0/96",
        "64:ff9b::/96",
        "64:ff9b:1::/48",
        "100::/64",
        "2001::/32",
        "2001:db8::/32",
        "2002::/16",
        "fc00::/7",
        "fe80::/10",
        "ff00::/8",
    )
]
_GLOBAL_V6 = ipaddress.ip_network("2000::/3")


class BlockedDestination(httpcore.ConnectError):
    """Raised instead of connecting to a destination the policy refuses."""


def _extra_denied() -> set[str]:
    out = set()
    for raw in os.getenv("CRAWLER_DENY_IPS", "").split(","):
        raw = raw.strip()
        if raw:
            try:
                out.add(str(ipaddress.ip_address(raw)))
            except ValueError:
                pass
    return out


def address_block_reason(address: str) -> Optional[str]:
    """None if the address is a public destination we may contact."""
    try:
        ip = ipaddress.ip_address(address.strip("[]").split("%", 1)[0])
    except ValueError:
        return "not an IP address"
    if str(ip) in _extra_denied():
        return "denied address (this server)"
    if ip.version == 4:
        if any(ip in net for net in _DENY_V4) or not ip.is_global:
            return f"non-public IPv4 {ip}"
        return None
    if any(ip in net for net in _DENY_V6) or ip not in _GLOBAL_V6 or not ip.is_global:
        return f"non-public IPv6 {ip}"
    return None


def url_block_reason(url: str | httpx.URL) -> Optional[str]:
    """Checks the URL itself, before anything is resolved."""
    u = httpx.URL(str(url))
    if u.scheme not in ("http", "https"):
        return "only http and https are allowed"
    if u.userinfo:
        return "credentials in URL"
    host = (u.host or "").rstrip(".").lower()
    if not host:
        return "no host"
    port = u.port or (443 if u.scheme == "https" else 80)
    if port not in ALLOWED_PORTS:
        return f"port {port} not allowed"
    if any(host == s or host.endswith("." + s) for s in BLOCKED_HOST_SUFFIXES):
        return "internal host name"
    if "." not in host and ":" not in host:
        return "single-label host"
    try:
        ipaddress.ip_address(host.strip("[]"))
    except ValueError:
        return None
    return address_block_reason(host)


class SafeNetworkBackend(httpcore.AsyncNetworkBackend):
    """Resolves, checks and connects in one step, so the checked IP is the one used."""

    def __init__(self, inner: httpcore.AsyncNetworkBackend):
        self._inner = inner

    async def connect_tcp(
        self,
        host: str,
        port: int,
        timeout: Optional[float] = None,
        local_address: Optional[str] = None,
        socket_options: Optional[Iterable[Any]] = None,
    ) -> httpcore.AsyncNetworkStream:
        if port not in ALLOWED_PORTS:
            raise BlockedDestination(f"port {port} not allowed")
        host = host.strip("[]")
        try:
            ipaddress.ip_address(host)
            candidates = [host]
        except ValueError:
            loop = asyncio.get_running_loop()
            try:
                infos = await asyncio.wait_for(
                    loop.getaddrinfo(host, port, type=socket.SOCK_STREAM), timeout or 10.0
                )
            except (OSError, asyncio.TimeoutError) as exc:
                raise httpcore.ConnectError(f"could not resolve {host}") from exc
            candidates = list(dict.fromkeys(info[4][0] for info in infos))
        allowed = [a for a in candidates if address_block_reason(a) is None]
        # Fail closed if ANY answer is private: a mixed answer is a rebinding tell.
        if not allowed or len(allowed) != len(candidates):
            raise BlockedDestination(f"{host} resolves to a non-public address")
        last_exc: Optional[Exception] = None
        for address in allowed[:2]:
            try:
                return await self._inner.connect_tcp(
                    address, port, timeout=timeout, local_address=local_address, socket_options=socket_options
                )
            except httpcore.ConnectError as exc:
                last_exc = exc
        raise httpcore.ConnectError(str(last_exc or "connect failed"))

    async def connect_unix_socket(self, *args: Any, **kwargs: Any) -> httpcore.AsyncNetworkStream:
        raise BlockedDestination("unix sockets are not allowed")

    async def sleep(self, seconds: float) -> None:
        await self._inner.sleep(seconds)


async def _check_request(request: httpx.Request) -> None:
    reason = url_block_reason(request.url)
    if reason:
        raise BlockedDestination(f"blocked {request.url.host}: {reason}")


def make_safe_client(
    *,
    user_agent: str,
    verify: bool = False,
    max_connections: int = 16,
    timeout: float = 8.0,
) -> httpx.AsyncClient:
    """An httpx client that can only reach public web servers.

    verify=False is deliberate for the crawler: many small-business sites have
    broken certificates, and we only read public pages (we never send data).
    """
    transport = httpx.AsyncHTTPTransport(
        verify=verify,
        retries=0,
        limits=httpx.Limits(max_connections=max_connections, max_keepalive_connections=4),
    )
    pool = transport._pool  # httpcore.AsyncConnectionPool
    if not hasattr(pool, "_network_backend"):  # fail closed if httpcore internals change
        raise RuntimeError("httpcore changed: cannot install the SSRF guard")
    from httpcore._backends.auto import AutoBackend

    pool._network_backend = SafeNetworkBackend(pool._network_backend or AutoBackend())
    return httpx.AsyncClient(
        transport=transport,
        headers={"User-Agent": user_agent},
        timeout=timeout,
        follow_redirects=True,
        max_redirects=MAX_REDIRECTS,
        trust_env=False,
        event_hooks={"request": [_check_request]},
    )


async def fetch_html(
    client: httpx.AsyncClient,
    url: str,
    *,
    timeout: float = 7.0,
    max_bytes: int = DEFAULT_MAX_BYTES,
) -> Optional[tuple[str, str]]:
    """GET a page; returns (final_url, html) or None if blocked, failed or not HTML."""
    if url_block_reason(url):
        return None
    try:
        async with client.stream("GET", url, timeout=timeout) as resp:
            ctype = resp.headers.get("content-type", "").lower()
            if resp.status_code >= 400 or "text/html" not in ctype:
                return None
            chunks: list[bytes] = []
            size = 0
            async for chunk in resp.aiter_bytes():
                size += len(chunk)
                if size > max_bytes:
                    break
                chunks.append(chunk)
            body = b"".join(chunks)
            encoding = resp.charset_encoding or "utf-8"
            return str(resp.url), body.decode(encoding, errors="replace")
    except (httpx.HTTPError, httpcore.ConnectError, UnicodeDecodeError, LookupError):
        return None


def host_of(url: str) -> str:
    return (urlsplit(url).hostname or "").lower()

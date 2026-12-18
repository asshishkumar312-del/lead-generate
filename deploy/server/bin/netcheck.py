"""Proves the worker's network sandbox. Run by deploy/server/bin/netcheck inside a copy of leads-worker.service."""
import errno
import socket
import sys

sys.path.insert(0, ".")
failed = 0


def check(name: str, host: str, port: int, want: str) -> None:
    global failed
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.sendto(b"x", (host, port))
        got = "open"
    except OSError as e:
        got = "blocked" if e.errno in (errno.EPERM, errno.EACCES) else f"error {e}"
    failed += got != want
    print("PASS" if got == want else "FAIL", name, got)


check("loopback MySQL port", "127.0.0.1", 3306, "blocked")
check("Studio API port", "127.0.0.1", 4101, "blocked")
check("cloud metadata", "169.254.169.254", 80, "blocked")
check("private network", "10.0.0.1", 80, "blocked")
check("own public address", "200.97.166.50", 443, "blocked")
check("public internet", "1.1.1.1", 53, "open")
import storage  # noqa: E402

print("PASS database over the Unix socket", storage.watch_stats())
import httpx  # noqa: E402

r = httpx.get("https://nominatim.openstreetmap.org/status", headers={"User-Agent": "ToolyconvertLeads/1.0"}, timeout=15)
print("PASS DNS and HTTPS", r.status_code)
sys.exit(1 if failed else 0)

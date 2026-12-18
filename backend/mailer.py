"""Sends Toolyconvert Leads emails through SMTP (Brevo, the same as Studio).

MAIL_TRANSPORT:
  log      - development default: the email is printed (and appended to
             MAIL_LOG_FILE if set) instead of being sent.
  smtp     - production: SMTP_HOST/PORT/USER/PASSWORD, from MAIL_FROM.
  disabled - production default until SMTP is configured: code emails are refused.

Leads uses its OWN Brevo account (decided 2026-12-18), separate from
Studio's, whose free 300/day is fully planned for Studio. This account's free
plan also allows 300/day; MAIL_DAILY_CAP (default 250) stops just below it.
"""

from __future__ import annotations

import os
import smtplib
import ssl
from email.message import EmailMessage
from email.utils import formataddr, make_msgid
from typing import Optional

SITE_NAME = "Toolyconvert Leads"


def transport() -> str:
    default = "disabled" if os.getenv("APP_ENV") == "production" else "log"
    value = (os.getenv("MAIL_TRANSPORT") or default).strip().lower()
    if value == "log" and os.getenv("APP_ENV") == "production":
        return "disabled"  # never print codes on the live server
    return value if value in ("log", "smtp", "disabled") else "disabled"


def available() -> bool:
    return transport() != "disabled"


def daily_cap() -> int:
    return max(0, int(os.getenv("MAIL_DAILY_CAP", "250")))


class MailError(Exception):
    pass


def send(to: str, subject: str, text: str, html: str) -> None:
    """Blocking; call through asyncio.to_thread. Raises MailError on failure."""
    mode = transport()
    if mode == "log":
        line = f"[mail] to={to} subject={subject!r}\n{text}\n"
        print(line, flush=True)
        log_file = os.getenv("MAIL_LOG_FILE")
        if log_file:
            with open(log_file, "a", encoding="utf-8") as fh:
                fh.write(line + "\n")
        return
    if mode != "smtp":
        raise MailError("email sending is disabled")

    host = os.getenv("SMTP_HOST", "smtp-relay.brevo.com")
    port = int(os.getenv("SMTP_PORT", "587"))
    sender = os.getenv("MAIL_FROM") or formataddr((SITE_NAME, "no-reply@leads.toolyconvert.com"))
    msg = EmailMessage()
    msg["From"] = sender
    msg["To"] = to
    msg["Subject"] = subject
    msg["Message-ID"] = make_msgid(domain="leads.toolyconvert.com")
    msg.set_content(text)
    msg.add_alternative(html, subtype="html")
    ctx = ssl.create_default_context()
    try:
        if port == 465:
            with smtplib.SMTP_SSL(host, port, context=ctx, timeout=20) as s:
                s.login(os.getenv("SMTP_USER", ""), os.getenv("SMTP_PASSWORD", ""))
                s.send_message(msg)
        else:
            with smtplib.SMTP(host, port, timeout=20) as s:
                s.starttls(context=ctx)  # required: never send credentials in clear text
                s.login(os.getenv("SMTP_USER", ""), os.getenv("SMTP_PASSWORD", ""))
                s.send_message(msg)
    except (smtplib.SMTPException, OSError) as exc:
        # The provider's message may contain the address: keep only the type.
        raise MailError(type(exc).__name__) from None


PURPOSE_TEXT = {
    "login": ("Your sign-in code", "Use it to sign in to {site}."),
    "reset": ("Your password reset code", "Use it to choose a new password for {site}."),
    "verify": ("Confirm your email", "Use it to confirm your email address for {site}."),
}


def code_email(purpose: str, code: str, ttl_minutes: int, site_url: Optional[str] = None) -> tuple[str, str, str]:
    """Returns (subject, text, html). Codes only, never links: nothing to phish."""
    title, line = PURPOSE_TEXT[purpose]
    line = line.format(site=SITE_NAME)
    subject = f"{code} is your {SITE_NAME} {'code' if purpose != 'reset' else 'password reset code'}"
    text = "\n".join(
        [
            f"{title}: {code}",
            "",
            line,
            f"It expires in {ttl_minutes} minutes and works only once.",
            "",
            "If you did not ask for this, ignore this email. Nobody can use your account without the code.",
            f"{SITE_NAME} never asks you to click a link to sign in.",
            "",
            f"{SITE_NAME}, a Toolyconvert product",
        ]
    )
    html = f"""<!doctype html>
<html lang="en"><body style="margin:0;padding:24px;background:#FAF9F5;font-family:-apple-system,'Segoe UI',Arial,sans-serif;color:#111216">
<div style="max-width:480px;margin:0 auto;background:#ffffff;border:1px solid #E4E1D8;border-radius:16px;padding:28px">
<p style="margin:0 0 4px;font-size:13px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#1d9e75">{SITE_NAME}</p>
<h1 style="margin:0 0 16px;font-size:20px">{title}</h1>
<p style="margin:0 0 20px;font-size:32px;font-weight:800;letter-spacing:.2em">{code}</p>
<p style="margin:0 0 12px;font-size:15px;color:#4B4F5C">{line} It expires in {ttl_minutes} minutes and works only once.</p>
<p style="margin:0;font-size:13px;color:#6B6F7B">If you did not ask for this, ignore this email. Nobody can use your account without the code.</p>
</div></body></html>"""
    return subject, text, html

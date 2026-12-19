"""CSV and Excel downloads.

Business data comes from public pages, so every cell is treated as untrusted:
nothing may start a spreadsheet formula, and phone numbers stay text (Excel
would otherwise show 9.19822E+11).
"""
from __future__ import annotations

import csv
import io
import re
from typing import Any

from openpyxl import Workbook
from openpyxl.cell.cell import ILLEGAL_CHARACTERS_RE
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

from analysis import audit_of, find_problems
from phones import clean_phone

STAGE_NAMES = {"proposal": "Proposal sent", "archived": "Not interested"}

# key, heading, Excel column width
CONTACT_COLUMNS = [
    ("business_name", "Business Name", 30),
    ("sub_category", "Type", 18),
    ("phone", "Phone", 20),
    ("whatsapp_link", "WhatsApp Link", 30),
    ("email", "Email", 30),
    ("website", "Website", 32),
    ("best_channel", "Best Way to Contact", 20),
    ("contact_name", "Owner / Contact", 20),
    ("address", "Address", 44),
    ("city", "City", 16),
    ("country", "Country", 16),
    ("opening_hours", "Opening Hours", 24),
    ("lead_score", "Lead Score", 11),
    ("signals_text", "What We Noticed", 48),
    ("offers_text", "What You Could Offer", 48),
    ("instagram", "Instagram", 28),
    ("facebook", "Facebook", 28),
    ("linkedin", "LinkedIn", 28),
    ("map_link", "Google Maps", 30),
    ("category", "Category", 22),
    ("status", "Status", 16),
    ("follow_up_on", "Follow Up On", 14),
    ("checked_on", "Last Checked", 14),
    ("notes", "Notes", 30),
]
MESSAGE_COLUMNS = [
    ("approach_strategy", "How to Approach", 46),
    ("personalized_email_subject", "Email Subject", 32),
    ("personalized_email_body", "Email Message", 64),
    ("personalized_whatsapp", "WhatsApp Message", 52),
]
LINK_KEYS = {"website", "whatsapp_link", "instagram", "facebook", "linkedin", "map_link"}
PHONE_SAFE = re.compile(r"^\+?[\d\s().\-x]+$")


def _text(value: Any) -> str:
    text = "" if value is None else str(value)
    return ILLEGAL_CHARACTERS_RE.sub("", text).replace("\r\n", "\n").strip()


def _best_channel(row: dict[str, Any]) -> str:
    if row["whatsapp_link"] and (row.get("recommended_channel") == "whatsapp" or not row["email"]):
        return "WhatsApp"
    if row["email"]:
        return "Email"
    if row["phone"]:
        return "Phone call"
    return "Visit or message online"


def _row(lead: dict[str, Any]) -> dict[str, Any]:
    row: dict[str, Any] = {k: _text(v) for k, v in lead.items() if isinstance(v, (str, int, float, type(None)))}
    for key, _, _ in CONTACT_COLUMNS + MESSAGE_COLUMNS:
        row.setdefault(key, "")
    if row["phone"].startswith("+"):
        row["phone"] = clean_phone(row["phone"])[0] or row["phone"]
    wa = re.sub(r"\D", "", row.get("whatsapp_number", ""))
    row["whatsapp_link"] = f"https://wa.me/{wa}" if wa else ""
    row["signals_text"] = "; ".join(_text(s) for s in (lead.get("signals") or []))
    if lead.get("lat") and lead.get("lon"):
        row["map_link"] = f"https://www.google.com/maps/search/?api=1&query={lead['lat']},{lead['lon']}"
    offers = [p["offer"] for p in find_problems(lead) if p["key"] != "unreachable"]
    row["offers_text"] = "; ".join(dict.fromkeys(offers))
    row["checked_on"] = _text(audit_of(lead).get("checked_at") or lead.get("crawled_at"))[:10]
    row["status"] = STAGE_NAMES.get(row["status"], row["status"].capitalize())
    row["best_channel"] = _best_channel(row)
    row["lead_score"] = int(lead.get("lead_score") or 0)
    return row


def _csv_cell(key: str, value: Any) -> Any:
    if isinstance(value, int):
        return value
    if key == "phone" and PHONE_SAFE.match(value):
        return value
    return f"'{value}" if value[:1] in ("=", "+", "-", "@", "\t") else value


def build_csv_bytes(run: dict[str, Any]) -> bytes:
    columns = CONTACT_COLUMNS + MESSAGE_COLUMNS
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow([label for _, label, _ in columns])
    for lead in run.get("leads", []):
        row = _row(lead)
        writer.writerow([_csv_cell(key, row[key]) for key, _, _ in columns])
    # The BOM makes Excel read accents and Hindi correctly.
    return buf.getvalue().encode("utf-8-sig")


HEADER_FILL = PatternFill("solid", start_color="047857")
HEADER_FONT = Font(name="Calibri", size=11, bold=True, color="FFFFFF")
BODY_FONT = Font(name="Calibri", size=11, color="1C1C1A")
BOLD_FONT = Font(name="Calibri", size=11, bold=True, color="1C1C1A")
LINK_FONT = Font(name="Calibri", size=11, color="0F52BA", underline="single")
ALT_FILL = PatternFill("solid", start_color="F7F7F4")
HIGH_FILL = PatternFill("solid", start_color="DCFCE7")
MID_FILL = PatternFill("solid", start_color="FEF9C3")
LINE = Border(bottom=Side(style="thin", color="E4E1D8"))


def _write_sheet(ws, columns, rows: list[dict[str, Any]], wrap: set[str], height) -> None:
    ws.append([label for _, label, _ in columns])
    for cell in ws[1]:
        cell.fill, cell.font = HEADER_FILL, HEADER_FONT
        cell.alignment = Alignment(horizontal="left", vertical="center")
    ws.row_dimensions[1].height = 26
    for r, row in enumerate(rows, start=2):
        for c, (key, _, _) in enumerate(columns, start=1):
            value = row[key]
            cell = ws.cell(row=r, column=c)
            if isinstance(value, int):
                cell.value = value
            elif value:
                cell.value = value
                cell.data_type = "s"  # text even if it starts with "="
                cell.number_format = "@"
            cell.font, cell.border = (BOLD_FONT if c == 1 else BODY_FONT), LINE
            cell.alignment = Alignment(horizontal="left", vertical="top" if wrap else "center", wrap_text=key in wrap)
            if r % 2:
                cell.fill = ALT_FILL
            if key == "lead_score":
                cell.alignment = Alignment(horizontal="center", vertical="center")
                if value >= 60:
                    cell.fill = HIGH_FILL
                elif value >= 40:
                    cell.fill = MID_FILL
            if value and key in LINK_KEYS and str(value).startswith(("http://", "https://")) and len(value) < 2000:
                cell.hyperlink, cell.font = value, LINK_FONT
            elif value and key == "email":
                cell.hyperlink, cell.font = f"mailto:{value}", LINK_FONT
        ws.row_dimensions[r].height = height(row)
    for c, (_, _, width) in enumerate(columns, start=1):
        ws.column_dimensions[get_column_letter(c)].width = width
    ws.freeze_panes = "B2"
    ws.auto_filter.ref = f"A1:{get_column_letter(len(columns))}{max(len(rows) + 1, 2)}"
    ws.page_setup.orientation = "landscape"
    ws.page_setup.fitToWidth, ws.page_setup.fitToHeight = 1, 0
    ws.sheet_properties.pageSetUpPr.fitToPage = True
    ws.print_title_rows = "1:1"


def _message_height(row: dict[str, Any]) -> float:
    lines = max(
        sum(len(line) // max(int(width * 0.95), 1) + 1 for line in row[key].split("\n"))
        for key, _, width in MESSAGE_COLUMNS
    )
    return min(max(lines, 2) * 15 + 6, 400)


def build_xlsx_bytes(run: dict[str, Any]) -> bytes:
    rows = [_row(lead) for lead in run.get("leads", [])]
    wb = Workbook()
    _write_sheet(wb.active, CONTACT_COLUMNS, rows, set(), lambda _row_: 22)
    wb.active.title = "Leads"

    # Long texts get their own sheet, so the contact list stays easy to scan.
    contact = [c for c in CONTACT_COLUMNS if c[0] in {"business_name", "phone", "email"}]
    _write_sheet(
        wb.create_sheet("Messages"), contact + MESSAGE_COLUMNS, rows, {k for k, _, _ in MESSAGE_COLUMNS}, _message_height
    )

    summary = wb.create_sheet("Summary")
    scores = [r["lead_score"] for r in rows]
    facts: list[tuple[str, Any]] = [
        ("Business type", _text(run.get("custom_keyword")) or (rows[0]["category"] if rows else _text(run.get("category")))),
        ("Location", _text(run.get("resolved_location")) or f"{_text(run.get('city'))}, {_text(run.get('country'))}"),
        ("Search radius (km)", run.get("radius_km") or ""),
        ("Your offer", _text(run.get("pitch_goal"))),
        ("Sender", ", ".join(x for x in (_text(run.get("sender_name")), _text(run.get("sender_company"))) if x)),
        ("Businesses in this file", len(rows)),
        ("With a phone number", sum(1 for r in rows if r["phone"])),
        ("With a mobile for WhatsApp", sum(1 for r in rows if r["whatsapp_link"])),
        ("With an email", sum(1 for r in rows if r["email"])),
        ("Without a website", sum(1 for r in rows if not r["website"])),
        ("Average lead score", round(sum(scores) / len(scores)) if scores else 0),
    ]
    for r, (label, value) in enumerate([("Campaign summary", ""), *facts], start=1):
        a, b = summary.cell(row=r, column=1, value=label), summary.cell(row=r, column=2, value=value)
        if isinstance(value, str) and value:
            b.data_type = "s"
        a.font, b.font = (HEADER_FONT, HEADER_FONT) if r == 1 else (BOLD_FONT, BODY_FONT)
        if r == 1:
            a.fill = b.fill = HEADER_FILL
        b.alignment = Alignment(horizontal="left", vertical="top", wrap_text=True)
        a.alignment = Alignment(vertical="top")
    summary.column_dimensions["A"].width, summary.column_dimensions["B"].width = 30, 70

    out = io.BytesIO()
    wb.save(out)
    return out.getvalue()

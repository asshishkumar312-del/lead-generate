from __future__ import annotations

import csv
import io
from typing import Any

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter

EXPORT_COLUMNS = [
    ("business_name", "Business Name"),
    ("category", "Category"),
    ("sub_category", "Specialty"),
    ("contact_name", "Contact / Owner"),
    ("phone", "Phone Number"),
    ("whatsapp_number", "WhatsApp Ready"),
    ("email", "Email"),
    ("website", "Website"),
    ("address", "Full Address"),
    ("city", "City"),
    ("country", "Country"),
    ("lead_score", "Lead Score"),
    ("status", "Status"),
    ("recommended_channel", "Best Channel"),
    ("approach_strategy", "How to Approach"),
    ("personalized_email_subject", "Personalized Email Subject"),
    ("personalized_email_body", "Personalized Email Body"),
    ("personalized_whatsapp", "Personalized WhatsApp Message"),
    ("instagram", "Instagram"),
    ("linkedin", "LinkedIn"),
    ("facebook", "Facebook"),
    ("signals_text", "Buying Signals"),
    ("notes", "Notes"),
]


def build_csv_bytes(run: dict[str, Any]) -> bytes:
    buf = io.StringIO()
    writer = csv.writer(buf, quoting=csv.QUOTE_MINIMAL)
    writer.writerow([label for _, label in EXPORT_COLUMNS])
    for lead in run.get("leads", []):
        row = []
        for key, _ in EXPORT_COLUMNS:
            if key == "signals_text":
                val = "; ".join(lead.get("signals") or [])
            else:
                val = lead.get(key, "")
            row.append("" if val is None else str(val))
        writer.writerow(row)
    return buf.getvalue().encode("utf-8-sig")


def build_xlsx_bytes(run: dict[str, Any]) -> bytes:
    wb = Workbook()
    ws = wb.active
    ws.title = "Leads Pipeline"

    header_fill = PatternFill(start_color="141413", end_color="141413", fill_type="solid")
    header_font = Font(name="Calibri", size=11, bold=True, color="FFFFFF")
    body_font = Font(name="Calibri", size=10, color="1C1C1A")
    alt_fill = PatternFill(start_color="F7F7F4", end_color="F7F7F4", fill_type="solid")
    high_score_fill = PatternFill(start_color="DCFCE7", end_color="DCFCE7", fill_type="solid")
    mid_score_fill = PatternFill(start_color="FEF9C3", end_color="FEF9C3", fill_type="solid")

    headers = [label for _, label in EXPORT_COLUMNS]
    ws.append(headers)

    for col_idx in range(1, len(headers) + 1):
        cell = ws.cell(row=1, column=col_idx)
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = Alignment(horizontal="left", vertical="center")
    ws.row_dimensions[1].height = 28

    leads = run.get("leads", [])
    for r_idx, lead in enumerate(leads, start=2):
        row_vals = [
            ("; ".join(lead.get("signals") or []) if key == "signals_text" else (lead.get(key, "") or ""))
            for key, _ in EXPORT_COLUMNS
        ]
        ws.append(row_vals)
        is_alt = r_idx % 2 == 0
        for c_idx, (key, _) in enumerate(EXPORT_COLUMNS, start=1):
            cell = ws.cell(row=r_idx, column=c_idx)
            cell.font = body_font
            wrap = key in {"approach_strategy", "personalized_email_body", "personalized_whatsapp", "address", "notes"}
            cell.alignment = Alignment(horizontal="left", vertical="top", wrap_text=wrap)
            if is_alt:
                cell.fill = alt_fill
            if key == "lead_score":
                score = int(lead.get("lead_score") or 0)
                cell.alignment = Alignment(horizontal="center", vertical="top")
                if score >= 75:
                    cell.fill = high_score_fill
                elif score >= 55:
                    cell.fill = mid_score_fill
            if key == "website" and lead.get("website"):
                cell.hyperlink = lead["website"]
                cell.font = Font(name="Calibri", size=10, color="0F52BA", underline="single")

    ws.freeze_panes = "B2"
    ws.auto_filter.ref = f"A1:{get_column_letter(len(headers))}{max(len(leads) + 1, 2)}"

    col_widths = {
        "business_name": 28,
        "category": 22,
        "sub_category": 18,
        "contact_name": 20,
        "phone": 18,
        "whatsapp_number": 16,
        "email": 28,
        "website": 30,
        "address": 34,
        "city": 16,
        "country": 14,
        "lead_score": 11,
        "status": 13,
        "recommended_channel": 14,
        "approach_strategy": 48,
        "personalized_email_subject": 34,
        "personalized_email_body": 54,
        "personalized_whatsapp": 46,
        "instagram": 26,
        "linkedin": 26,
        "facebook": 26,
        "signals_text": 42,
        "notes": 28,
    }
    for idx, (key, _) in enumerate(EXPORT_COLUMNS, start=1):
        ws.column_dimensions[get_column_letter(idx)].width = col_widths.get(key, 20)

    # Summary sheet
    summary = wb.create_sheet(title="Campaign Summary")
    with_email = sum(1 for l in leads if l.get("email"))
    with_phone = sum(1 for l in leads if l.get("phone"))
    with_wa = sum(1 for l in leads if l.get("whatsapp_number"))
    avg_score = round(sum(int(l.get("lead_score") or 0) for l in leads) / len(leads), 1) if leads else 0

    meta_rows = [
        ("Campaign ID", run.get("id", "")),
        ("Niche / Category", run.get("category", "")),
        ("Resolved Location", run.get("resolved_location") or f"{run.get('city', '')}, {run.get('country', '')}"),
        ("Search Radius (km)", run.get("radius_km", "")),
        ("Offer / Pitch", run.get("pitch_goal", "")),
        ("Sender", f"{run.get('sender_name', '')} ({run.get('sender_company', '')})"),
        ("Total Leads Generated", len(leads)),
        ("Verified Emails", with_email),
        ("Direct Phone Numbers", with_phone),
        ("WhatsApp Ready Leads", with_wa),
        ("Average Lead Score", avg_score),
    ]
    summary.append(["Metric", "Value"])
    summary["A1"].fill = header_fill
    summary["A1"].font = header_font
    summary["B1"].fill = header_fill
    summary["B1"].font = header_font
    for k, v in meta_rows:
        summary.append([k, v])
    summary.column_dimensions["A"].width = 28
    summary.column_dimensions["B"].width = 56

    out = io.BytesIO()
    wb.save(out)
    return out.getvalue()

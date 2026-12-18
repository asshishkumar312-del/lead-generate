import csv
import io

import pytest
from openpyxl import load_workbook

from crawler import _build_overpass_query, keyword_stem
from exporter import build_csv_bytes, build_xlsx_bytes
from phones import clean_phone
from sample_data import sample_run


@pytest.mark.parametrize(
    ("raw", "region", "shown", "whatsapp"),
    [
        ("020 25676893", "IN", "+91 20 2567 6893", ""),  # Pune landline
        ("096074 20066", "IN", "+91 96074 20066", "919607420066"),
        ("+91 86056 89990", "", "+91 86056 89990", "918605689990"),
        ("020 25676893; 9607420066", "IN", "+91 20 2567 6893", "919607420066"),
        ("020 7946 0958", "GB", "+44 20 7946 0958", ""),
        ("030/90184000", "DE", "+49 30 90184000", ""),
        ("(512) 416-1601", "US", "+1 512-416-1601", "15124161601"),
        ("%2B971501234567", "AE", "+971 50 123 4567", "971501234567"),
        ("12345678", "IN", "12345678", ""),
        ("", "IN", "", ""),
    ],
)
def test_clean_phone(raw, region, shown, whatsapp):
    assert clean_phone(raw, region) == (shown, whatsapp)


def test_sample_is_complete_and_made_up():
    run = sample_run()
    assert len(run["leads"]) == 8
    for lead in run["leads"]:
        assert "555-01" in lead["phone"]
        assert not lead["email"] or lead["email"].endswith(".example.com")
        assert "..." not in lead["personalized_email_body"] + lead["personalized_whatsapp"]


def _rows(run):
    return list(csv.DictReader(io.StringIO(build_csv_bytes(run).decode("utf-8-sig"))))


def test_csv_and_xlsx_have_the_same_contacts():
    run = sample_run()
    rows = _rows(run)
    wb = load_workbook(io.BytesIO(build_xlsx_bytes(run)))
    assert wb.sheetnames == ["Leads", "Messages", "Summary"]
    sheet = list(wb["Leads"].iter_rows(values_only=True))
    assert [r["Business Name"] for r in rows] == [r[0] for r in sheet[1:]]
    assert [r["Phone"] for r in rows] == [r[2] for r in sheet[1:]]
    landline = next(r for r in rows if r["Business Name"] == "Harbor Street Pizza")
    assert landline["WhatsApp Link"] == "" and landline["Best Way to Contact"] == "Phone call"


def test_business_text_cannot_become_a_formula():
    run = sample_run()
    run["leads"] = run["leads"][:1]
    run["leads"][0].update(
        business_name='=HYPERLINK("http://evil.test","x")', notes="@SUM(1)\x07", phone="+1+cmd|' /C calc'!A0", website="javascript:alert(1)"
    )
    run["city"] = "=1+1"
    row = _rows(run)[0]
    assert row["Business Name"].startswith("'=") and row["Notes"].startswith("'@") and row["Phone"].startswith("'+")
    ws = load_workbook(io.BytesIO(build_xlsx_bytes(run)))["Leads"]
    assert ws["A2"].data_type == "s" and ws["F2"].hyperlink is None


def test_empty_run_still_exports():
    run = {**sample_run(), "leads": []}
    assert _rows(run) == []
    assert load_workbook(io.BytesIO(build_xlsx_bytes(run)))["Leads"].max_row == 1


def test_typed_business_types_are_understood():
    assert keyword_stem("Plumbers") == "plumber"
    assert keyword_stem("Pharmacies") == "pharmacy"
    assert keyword_stem("Yoga Classes") == "yoga class"
    assert keyword_stem("Glass") == "glass"
    assert '["craft"="plumber"]' in _build_overpass_query("custom", "Plumbers", 1, 2, 3000, 20)

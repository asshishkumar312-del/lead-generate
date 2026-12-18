from __future__ import annotations

import hashlib
import json
import os
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Optional

DB_PATH = (
    Path("/tmp/vantage_leads.db")
    if os.getenv("VERCEL")
    else Path(__file__).resolve().parent / "data" / "leads.db"
)

USE_BLOB = bool(os.getenv("BLOB_READ_WRITE_TOKEN") or os.getenv("BLOB_STORE_ID"))

_MEM_RUNS: dict[str, dict[str, Any]] = {}
_MEM_LEAD_TO_RUN: dict[str, str] = {}
_STARTED_RUNS: set[str] = set()
_MEM_USERS: dict[str, dict[str, Any]] = {}
_MEM_EMAIL_TO_USER: dict[str, str] = {}


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _blob_sync():
    from vercel.blob import sync as blob_sync
    return blob_sync


def _blob_put_json(pathname: str, payload: Any) -> None:
    b = _blob_sync()
    raw = json.dumps(payload).encode("utf-8")
    b.put_blob(
        pathname,
        raw,
        access="public",
        content_type="application/json",
        add_random_suffix=False,
        allow_overwrite=True,
        cache_control_max_age=0,
    )


def _blob_get_json(pathname: str) -> Optional[Any]:
    b = _blob_sync()
    try:
        res = b.get_blob(pathname, access="public")
        return json.loads(res.body.decode("utf-8"))
    except Exception:
        return None


def get_conn() -> sqlite3.Connection:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(DB_PATH), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("PRAGMA foreign_keys=ON;")
    return conn


def init_db() -> None:
    if USE_BLOB:
        return
    conn = get_conn()
    try:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS runs (
                id TEXT PRIMARY KEY,
                category TEXT NOT NULL,
                custom_keyword TEXT DEFAULT '',
                country TEXT NOT NULL,
                city TEXT NOT NULL,
                area TEXT DEFAULT '',
                radius_km INTEGER DEFAULT 6,
                target_count INTEGER DEFAULT 25,
                freshness_mode TEXT DEFAULT 'balanced_crawl',
                require_phone_or_email INTEGER DEFAULT 0,
                only_missing_website INTEGER DEFAULT 0,
                pitch_goal TEXT NOT NULL,
                sender_name TEXT DEFAULT '',
                sender_company TEXT DEFAULT '',
                resolved_location TEXT DEFAULT '',
                status TEXT DEFAULT 'queued',
                progress_pct INTEGER DEFAULT 0,
                current_stage TEXT DEFAULT 'Initializing',
                logs_json TEXT DEFAULT '[]',
                error_message TEXT DEFAULT '',
                created_at TEXT NOT NULL,
                completed_at TEXT,
                user_id TEXT DEFAULT '',
                credits_charged INTEGER DEFAULT 0
            );

            CREATE TABLE IF NOT EXISTS users (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                company TEXT DEFAULT '',
                email TEXT UNIQUE NOT NULL,
                password_hash TEXT NOT NULL,
                plan TEXT DEFAULT 'free_trial',
                credits_total INTEGER DEFAULT 25,
                credits_used INTEGER DEFAULT 0,
                billing_status TEXT DEFAULT 'trial',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS leads (
                id TEXT PRIMARY KEY,
                run_id TEXT NOT NULL REFERENCES runs(id) ON DELETE CASCADE,
                business_name TEXT NOT NULL,
                category TEXT NOT NULL,
                sub_category TEXT DEFAULT '',
                contact_name TEXT DEFAULT '',
                phone TEXT DEFAULT '',
                whatsapp_number TEXT DEFAULT '',
                email TEXT DEFAULT '',
                website TEXT DEFAULT '',
                address TEXT DEFAULT '',
                area TEXT DEFAULT '',
                city TEXT DEFAULT '',
                country TEXT DEFAULT '',
                lat REAL,
                lon REAL,
                opening_hours TEXT DEFAULT '',
                instagram TEXT DEFAULT '',
                linkedin TEXT DEFAULT '',
                facebook TEXT DEFAULT '',
                lead_score INTEGER DEFAULT 50,
                signals_json TEXT DEFAULT '[]',
                approach_strategy TEXT DEFAULT '',
                recommended_channel TEXT DEFAULT 'email',
                personalized_email_subject TEXT DEFAULT '',
                personalized_email_body TEXT DEFAULT '',
                personalized_whatsapp TEXT DEFAULT '',
                status TEXT DEFAULT 'new',
                notes TEXT DEFAULT '',
                source TEXT DEFAULT 'Public Business Directory',
                crawled_at TEXT NOT NULL,
                last_contacted_at TEXT
            );

            CREATE INDEX IF NOT EXISTS idx_leads_run_id ON leads(run_id);
            CREATE INDEX IF NOT EXISTS idx_leads_score ON leads(lead_score DESC);

            CREATE TABLE IF NOT EXISTS outreach_events (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                lead_id TEXT NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
                channel TEXT NOT NULL,
                recipient TEXT NOT NULL,
                subject TEXT DEFAULT '',
                message TEXT NOT NULL,
                created_at TEXT NOT NULL
            );
            """
        )
        for col_sql in (
            "ALTER TABLE runs ADD COLUMN user_id TEXT DEFAULT ''",
            "ALTER TABLE runs ADD COLUMN credits_charged INTEGER DEFAULT 0",
        ):
            try:
                conn.execute(col_sql)
            except sqlite3.OperationalError:
                pass
        conn.commit()
    finally:
        conn.close()


def mark_run_started(run_id: str) -> bool:
    """Returns True if this process hasn't started the crawl yet."""
    if run_id in _STARTED_RUNS:
        return False
    _STARTED_RUNS.add(run_id)
    return True


def create_run(run_data: dict[str, Any]) -> None:
    if USE_BLOB:
        record = {
            "id": run_data["id"],
            "category": run_data["category"],
            "custom_keyword": run_data.get("custom_keyword", ""),
            "country": run_data["country"],
            "city": run_data["city"],
            "area": run_data.get("area", ""),
            "radius_km": run_data.get("radius_km", 6),
            "target_count": run_data.get("target_count", 25),
            "freshness_mode": run_data.get("freshness_mode", "balanced_crawl"),
            "require_phone_or_email": bool(run_data.get("require_phone_or_email")),
            "only_missing_website": bool(run_data.get("only_missing_website")),
            "pitch_goal": run_data["pitch_goal"],
            "sender_name": run_data.get("sender_name", ""),
            "sender_company": run_data.get("sender_company", ""),
            "resolved_location": run_data.get("resolved_location", ""),
            "status": run_data.get("status", "queued"),
            "progress_pct": run_data.get("progress_pct", 0),
            "current_stage": run_data.get("current_stage", "Queued"),
            "logs": list(run_data.get("logs", [])),
            "error_message": "",
            "created_at": run_data["created_at"],
            "completed_at": None,
            "user_id": run_data.get("user_id", ""),
            "credits_charged": 0,
            "leads": [],
            "request_payload": run_data.get("request_payload"),
        }
        _MEM_RUNS[record["id"]] = record
        _blob_put_json(f"vantage/runs/{record['id']}.json", record)
        return

    conn = get_conn()
    try:
        conn.execute(
            """
            INSERT INTO runs (
                id, category, custom_keyword, country, city, area, radius_km,
                target_count, freshness_mode, require_phone_or_email, only_missing_website,
                pitch_goal, sender_name, sender_company, resolved_location,
                status, progress_pct, current_stage, logs_json, created_at, user_id, credits_charged
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
            """,
            (
                run_data["id"],
                run_data["category"],
                run_data.get("custom_keyword", ""),
                run_data["country"],
                run_data["city"],
                run_data.get("area", ""),
                run_data.get("radius_km", 6),
                run_data.get("target_count", 25),
                run_data.get("freshness_mode", "balanced_crawl"),
                1 if run_data.get("require_phone_or_email") else 0,
                1 if run_data.get("only_missing_website") else 0,
                run_data["pitch_goal"],
                run_data.get("sender_name", ""),
                run_data.get("sender_company", ""),
                run_data.get("resolved_location", ""),
                run_data.get("status", "queued"),
                run_data.get("progress_pct", 0),
                run_data.get("current_stage", "Queued"),
                json.dumps(run_data.get("logs", [])),
                run_data["created_at"],
                run_data.get("user_id", ""),
            ),
        )
        conn.commit()
    finally:
        conn.close()


def update_run_progress(
    run_id: str,
    *,
    status: Optional[str] = None,
    progress_pct: Optional[int] = None,
    current_stage: Optional[str] = None,
    log_line: Optional[str] = None,
    resolved_location: Optional[str] = None,
    error_message: Optional[str] = None,
    completed_at: Optional[str] = None,
) -> None:
    if USE_BLOB:
        run = _MEM_RUNS.get(run_id) or _blob_get_json(f"vantage/runs/{run_id}.json")
        if not run:
            return
        _MEM_RUNS[run_id] = run
        logs = run.get("logs") or []
        if log_line:
            logs.append({"ts": utc_now(), "message": log_line})
            run["logs"] = logs[-80:]
        if status is not None:
            run["status"] = status
        if progress_pct is not None:
            run["progress_pct"] = progress_pct
        if current_stage is not None:
            run["current_stage"] = current_stage
        if resolved_location is not None:
            run["resolved_location"] = resolved_location
        if error_message is not None:
            run["error_message"] = error_message
        if completed_at is not None:
            run["completed_at"] = completed_at

        if status in ("completed", "failed"):
            _blob_put_json(f"vantage/runs/{run_id}.json", run)
        return

    conn = get_conn()
    try:
        row = conn.execute("SELECT logs_json FROM runs WHERE id = ?", (run_id,)).fetchone()
        if not row:
            return
        logs = json.loads(row["logs_json"] or "[]")
        if log_line:
            logs.append({"ts": utc_now(), "message": log_line})
            logs = logs[-80:]

        fields: list[str] = ["logs_json = ?"]
        params: list[Any] = [json.dumps(logs)]

        if status is not None:
            fields.append("status = ?")
            params.append(status)
        if progress_pct is not None:
            fields.append("progress_pct = ?")
            params.append(progress_pct)
        if current_stage is not None:
            fields.append("current_stage = ?")
            params.append(current_stage)
        if resolved_location is not None:
            fields.append("resolved_location = ?")
            params.append(resolved_location)
        if error_message is not None:
            fields.append("error_message = ?")
            params.append(error_message)
        if completed_at is not None:
            fields.append("completed_at = ?")
            params.append(completed_at)

        params.append(run_id)
        conn.execute(f"UPDATE runs SET {', '.join(fields)} WHERE id = ?", params)
        conn.commit()
    finally:
        conn.close()


def insert_leads(leads: list[dict[str, Any]]) -> None:
    if not leads:
        return
    if USE_BLOB:
        run_id = leads[0]["run_id"]
        run = _MEM_RUNS.get(run_id) or _blob_get_json(f"vantage/runs/{run_id}.json")
        if not run:
            return
        hydrated = []
        for item in leads:
            lead_copy = {**item}
            lead_copy.setdefault("status", "new")
            lead_copy.setdefault("notes", "")
            lead_copy.setdefault("last_contacted_at", None)
            lead_copy.setdefault("outreach_events", [])
            hydrated.append(lead_copy)
            _MEM_LEAD_TO_RUN[item["id"]] = run_id
            _blob_put_json(f"vantage/leads/{item['id']}.json", {"run_id": run_id})
        run["leads"] = hydrated
        _MEM_RUNS[run_id] = run
        _blob_put_json(f"vantage/runs/{run_id}.json", run)
        return

    conn = get_conn()
    try:
        conn.executemany(
            """
            INSERT OR REPLACE INTO leads (
                id, run_id, business_name, category, sub_category, contact_name,
                phone, whatsapp_number, email, website, address, area, city, country,
                lat, lon, opening_hours, instagram, linkedin, facebook,
                lead_score, signals_json, approach_strategy, recommended_channel,
                personalized_email_subject, personalized_email_body, personalized_whatsapp,
                status, notes, source, crawled_at, last_contacted_at
            ) VALUES (
                ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
                ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
            )
            """,
            [
                (
                    item["id"],
                    item["run_id"],
                    item["business_name"],
                    item["category"],
                    item.get("sub_category", ""),
                    item.get("contact_name", ""),
                    item.get("phone", ""),
                    item.get("whatsapp_number", ""),
                    item.get("email", ""),
                    item.get("website", ""),
                    item.get("address", ""),
                    item.get("area", ""),
                    item.get("city", ""),
                    item.get("country", ""),
                    item.get("lat"),
                    item.get("lon"),
                    item.get("opening_hours", ""),
                    item.get("instagram", ""),
                    item.get("linkedin", ""),
                    item.get("facebook", ""),
                    item.get("lead_score", 50),
                    json.dumps(item.get("signals", [])),
                    item.get("approach_strategy", ""),
                    item.get("recommended_channel", "email"),
                    item.get("personalized_email_subject", ""),
                    item.get("personalized_email_body", ""),
                    item.get("personalized_whatsapp", ""),
                    item.get("status", "new"),
                    item.get("notes", ""),
                    item.get("source", "Public Business Directory"),
                    item["crawled_at"],
                    item.get("last_contacted_at"),
                )
                for item in leads
            ],
        )
        conn.commit()
    finally:
        conn.close()


def _hydrate_lead(row: sqlite3.Row) -> dict[str, Any]:
    d = dict(row)
    d["signals"] = json.loads(d.pop("signals_json", "[]") or "[]")
    return d


def _hydrate_run(row: sqlite3.Row, lead_count: Optional[int] = None) -> dict[str, Any]:
    d = dict(row)
    d["logs"] = json.loads(d.pop("logs_json", "[]") or "[]")
    d["require_phone_or_email"] = bool(d.get("require_phone_or_email"))
    d["only_missing_website"] = bool(d.get("only_missing_website"))
    if lead_count is not None:
        d["lead_count"] = lead_count
    return d


def get_run(run_id: str) -> Optional[dict[str, Any]]:
    if USE_BLOB:
        run = _MEM_RUNS.get(run_id)
        if not run:
            run = _blob_get_json(f"vantage/runs/{run_id}.json")
            if run:
                _MEM_RUNS[run_id] = run
        if not run:
            return None
        out = {k: v for k, v in run.items() if k != "request_payload"}
        out["lead_count"] = len(out.get("leads", []))
        return out

    conn = get_conn()
    try:
        row = conn.execute("SELECT * FROM runs WHERE id = ?", (run_id,)).fetchone()
        if not row:
            return None
        leads_rows = conn.execute(
            "SELECT * FROM leads WHERE run_id = ? ORDER BY lead_score DESC, business_name ASC",
            (run_id,),
        ).fetchall()
        run_dict = _hydrate_run(row, lead_count=len(leads_rows))
        run_dict["leads"] = [_hydrate_lead(r) for r in leads_rows]
        return run_dict
    finally:
        conn.close()


def get_run_request_payload(run_id: str) -> Optional[dict[str, Any]]:
    if USE_BLOB:
        run = _MEM_RUNS.get(run_id) or _blob_get_json(f"vantage/runs/{run_id}.json")
        return (run or {}).get("request_payload")
    return None


def list_runs(limit: int = 20) -> list[dict[str, Any]]:
    if USE_BLOB:
        runs_map: dict[str, dict[str, Any]] = {}
        for rid, r in _MEM_RUNS.items():
            runs_map[rid] = r
        try:
            b = _blob_sync()
            for item in b.query_blobs(prefix="vantage/runs/", page_size=50):
                rid = item.pathname.split("/")[-1].replace(".json", "")
                if rid not in runs_map:
                    data = _blob_get_json(item.pathname)
                    if data:
                        runs_map[rid] = data
                        _MEM_RUNS[rid] = data
        except Exception:
            pass
        summaries = []
        for r in runs_map.values():
            s = {k: v for k, v in r.items() if k not in ("leads", "request_payload")}
            s["lead_count"] = len(r.get("leads", []))
            summaries.append(s)
        summaries.sort(key=lambda x: x.get("created_at", ""), reverse=True)
        return summaries[:limit]

    conn = get_conn()
    try:
        rows = conn.execute(
            """
            SELECT r.*, COUNT(l.id) AS lead_count
            FROM runs r
            LEFT JOIN leads l ON l.run_id = r.id
            GROUP BY r.id
            ORDER BY r.created_at DESC
            LIMIT ?
            """,
            (limit,),
        ).fetchall()
        return [_hydrate_run(r, lead_count=r["lead_count"]) for r in rows]
    finally:
        conn.close()


def get_lead(lead_id: str) -> Optional[dict[str, Any]]:
    if USE_BLOB:
        run_id = _MEM_LEAD_TO_RUN.get(lead_id)
        if not run_id:
            meta = _blob_get_json(f"vantage/leads/{lead_id}.json")
            if meta:
                run_id = meta.get("run_id")
        run = (_MEM_RUNS.get(run_id) or _blob_get_json(f"vantage/runs/{run_id}.json")) if run_id else None
        if not run:
            for r in list_runs(limit=25):
                full = get_run(r["id"])
                if full and any(l["id"] == lead_id for l in full.get("leads", [])):
                    run = full
                    break
        if not run:
            return None
        for l in run.get("leads", []):
            if l["id"] == lead_id:
                lead = {**l}
                lead["run_context"] = {
                    "id": run["id"],
                    "category": run["category"],
                    "city": run["city"],
                    "country": run["country"],
                    "pitch_goal": run["pitch_goal"],
                    "sender_name": run.get("sender_name", ""),
                    "sender_company": run.get("sender_company", ""),
                }
                return lead
        return None

    conn = get_conn()
    try:
        row = conn.execute("SELECT * FROM leads WHERE id = ?", (lead_id,)).fetchone()
        if not row:
            return None
        lead = _hydrate_lead(row)
        events = conn.execute(
            "SELECT * FROM outreach_events WHERE lead_id = ? ORDER BY created_at DESC",
            (lead_id,),
        ).fetchall()
        lead["outreach_events"] = [dict(e) for e in events]
        run_row = conn.execute(
            "SELECT id, category, city, country, pitch_goal, sender_name, sender_company FROM runs WHERE id = ?",
            (lead["run_id"],),
        ).fetchone()
        if run_row:
            lead["run_context"] = dict(run_row)
        return lead
    finally:
        conn.close()


def update_lead(lead_id: str, updates: dict[str, Any]) -> Optional[dict[str, Any]]:
    allowed = {
        "status",
        "contact_name",
        "email",
        "phone",
        "notes",
        "personalized_email_subject",
        "personalized_email_body",
        "personalized_whatsapp",
    }
    clean = {k: v for k, v in updates.items() if k in allowed and v is not None}
    if not clean:
        return get_lead(lead_id)

    if USE_BLOB:
        lead = get_lead(lead_id)
        if not lead:
            return None
        run_id = lead["run_id"]
        run = _MEM_RUNS.get(run_id) or _blob_get_json(f"vantage/runs/{run_id}.json")
        if run:
            for item in run.get("leads", []):
                if item["id"] == lead_id:
                    item.update(clean)
                    break
            _MEM_RUNS[run_id] = run
            _blob_put_json(f"vantage/runs/{run_id}.json", run)
        return get_lead(lead_id)

    conn = get_conn()
    try:
        fields = [f"{k} = ?" for k in clean]
        params = list(clean.values()) + [lead_id]
        conn.execute(f"UPDATE leads SET {', '.join(fields)} WHERE id = ?", params)
        conn.commit()
    finally:
        conn.close()
    return get_lead(lead_id)


def log_outreach(
    lead_id: str,
    *,
    channel: str,
    recipient: str,
    subject: str,
    message: str,
) -> Optional[dict[str, Any]]:
    now = utc_now()
    if USE_BLOB:
        lead = get_lead(lead_id)
        if not lead:
            return None
        run_id = lead["run_id"]
        run = _MEM_RUNS.get(run_id) or _blob_get_json(f"vantage/runs/{run_id}.json")
        if run:
            for item in run.get("leads", []):
                if item["id"] == lead_id:
                    events = item.setdefault("outreach_events", [])
                    events.insert(
                        0,
                        {
                            "id": len(events) + 1,
                            "lead_id": lead_id,
                            "channel": channel,
                            "recipient": recipient,
                            "subject": subject,
                            "message": message,
                            "created_at": now,
                        },
                    )
                    if item.get("status") != "replied":
                        item["status"] = "contacted"
                    item["last_contacted_at"] = now
                    break
            _MEM_RUNS[run_id] = run
            _blob_put_json(f"vantage/runs/{run_id}.json", run)
        return get_lead(lead_id)

    conn = get_conn()
    try:
        conn.execute(
            """
            INSERT INTO outreach_events (lead_id, channel, recipient, subject, message, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (lead_id, channel, recipient, subject, message, now),
        )
        conn.execute(
            """
            UPDATE leads
            SET status = CASE WHEN status = 'replied' THEN 'replied' ELSE 'contacted' END,
                last_contacted_at = ?
            WHERE id = ?
            """,
            (now, lead_id),
        )
        conn.commit()
    finally:
        conn.close()
    return get_lead(lead_id)


def get_existing_business_names() -> set[str]:
    if USE_BLOB:
        names: set[str] = set()
        for r in list_runs(limit=25):
            full = get_run(r["id"])
            for l in (full or {}).get("leads", []):
                if l.get("business_name"):
                    names.add(l["business_name"].lower())
        return names

    conn = get_conn()
    try:
        rows = conn.execute("SELECT DISTINCT LOWER(business_name) AS bn FROM leads").fetchall()
        return {r["bn"] for r in rows if r["bn"]}
    finally:
        conn.close()


def bulk_update_lead_status(lead_ids: list[str], status: str) -> int:
    if not lead_ids:
        return 0
    if USE_BLOB:
        id_set = set(lead_ids)
        touched_runs: dict[str, dict[str, Any]] = {}
        count = 0
        for lid in lead_ids:
            lead = get_lead(lid)
            if not lead:
                continue
            rid = lead["run_id"]
            if rid not in touched_runs:
                run = _MEM_RUNS.get(rid) or _blob_get_json(f"vantage/runs/{rid}.json")
                if run:
                    touched_runs[rid] = run
        for rid, run in touched_runs.items():
            for item in run.get("leads", []):
                if item["id"] in id_set:
                    item["status"] = status
                    count += 1
            _MEM_RUNS[rid] = run
            _blob_put_json(f"vantage/runs/{rid}.json", run)
        return count

    conn = get_conn()
    try:
        placeholders = ",".join("?" for _ in lead_ids)
        cur = conn.execute(
            f"UPDATE leads SET status = ? WHERE id IN ({placeholders})",
            [status, *lead_ids],
        )
        conn.commit()
        return cur.rowcount
    finally:
        conn.close()


def get_usage_stats() -> dict[str, int]:
    if USE_BLOB:
        runs = list_runs(limit=50)
        total_leads = sum(r.get("lead_count", 0) for r in runs)
        total_runs = sum(1 for r in runs if r.get("status") == "completed")
        return {
            "total_leads": int(total_leads),
            "total_runs": int(total_runs),
            "total_outreach": 0,
        }

    conn = get_conn()
    try:
        total_leads = conn.execute("SELECT COUNT(*) AS c FROM leads").fetchone()["c"]
        total_runs = conn.execute("SELECT COUNT(*) AS c FROM runs WHERE status = 'completed'").fetchone()["c"]
        total_outreach = conn.execute("SELECT COUNT(*) AS c FROM outreach_events").fetchone()["c"]
        return {
            "total_leads": int(total_leads),
            "total_runs": int(total_runs),
            "total_outreach": int(total_outreach),
        }
    finally:
        conn.close()


def _email_key(email: str) -> str:
    return hashlib.sha256(email.strip().lower().encode("utf-8")).hexdigest()[:32]


def create_user(user_data: dict[str, Any]) -> dict[str, Any]:
    email = user_data["email"].strip().lower()
    now = utc_now()
    record = {
        "id": user_data["id"],
        "name": user_data["name"],
        "company": user_data.get("company", ""),
        "email": email,
        "password_hash": user_data["password_hash"],
        "plan": user_data.get("plan", "free_trial"),
        "credits_total": int(user_data.get("credits_total", 25)),
        "credits_used": int(user_data.get("credits_used", 0)),
        "billing_status": user_data.get("billing_status", "trial"),
        "created_at": now,
        "updated_at": now,
    }
    if USE_BLOB:
        _MEM_USERS[record["id"]] = record
        _MEM_EMAIL_TO_USER[email] = record["id"]
        _blob_put_json(f"vantage/users/{record['id']}.json", record)
        _blob_put_json(f"vantage/users_by_email/{_email_key(email)}.json", {"user_id": record["id"]})
        return record

    conn = get_conn()
    try:
        conn.execute(
            """
            INSERT INTO users (
                id, name, company, email, password_hash, plan,
                credits_total, credits_used, billing_status, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                record["id"],
                record["name"],
                record["company"],
                record["email"],
                record["password_hash"],
                record["plan"],
                record["credits_total"],
                record["credits_used"],
                record["billing_status"],
                record["created_at"],
                record["updated_at"],
            ),
        )
        conn.commit()
    finally:
        conn.close()
    return record


def get_user_by_id(user_id: str) -> Optional[dict[str, Any]]:
    if not user_id:
        return None
    if USE_BLOB:
        user = _MEM_USERS.get(user_id) or _blob_get_json(f"vantage/users/{user_id}.json")
        if user:
            _MEM_USERS[user_id] = user
        return user

    conn = get_conn()
    try:
        row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        return dict(row) if row else None
    finally:
        conn.close()


def get_user_by_email(email: str) -> Optional[dict[str, Any]]:
    norm = (email or "").strip().lower()
    if not norm:
        return None
    if USE_BLOB:
        uid = _MEM_EMAIL_TO_USER.get(norm)
        if not uid:
            meta = _blob_get_json(f"vantage/users_by_email/{_email_key(norm)}.json")
            uid = (meta or {}).get("user_id")
            if uid:
                _MEM_EMAIL_TO_USER[norm] = uid
        return get_user_by_id(uid) if uid else None

    conn = get_conn()
    try:
        row = conn.execute("SELECT * FROM users WHERE LOWER(email) = ?", (norm,)).fetchone()
        return dict(row) if row else None
    finally:
        conn.close()


def update_user_plan_and_credits(
    user_id: str,
    *,
    plan: str,
    credits_total: int,
    reset_used: bool = True,
    billing_status: str = "beta_activated",
) -> Optional[dict[str, Any]]:
    now = utc_now()
    if USE_BLOB:
        user = get_user_by_id(user_id)
        if not user:
            return None
        user["plan"] = plan
        user["credits_total"] = int(credits_total)
        if reset_used:
            user["credits_used"] = 0
        user["billing_status"] = billing_status
        user["updated_at"] = now
        _MEM_USERS[user_id] = user
        _blob_put_json(f"vantage/users/{user_id}.json", user)
        return user

    conn = get_conn()
    try:
        if reset_used:
            conn.execute(
                """
                UPDATE users
                SET plan = ?, credits_total = ?, credits_used = 0, billing_status = ?, updated_at = ?
                WHERE id = ?
                """,
                (plan, int(credits_total), billing_status, now, user_id),
            )
        else:
            conn.execute(
                """
                UPDATE users
                SET plan = ?, credits_total = ?, billing_status = ?, updated_at = ?
                WHERE id = ?
                """,
                (plan, int(credits_total), billing_status, now, user_id),
            )
        conn.commit()
    finally:
        conn.close()
    return get_user_by_id(user_id)


def grant_user_credits(user_id: str, additional_credits: int) -> Optional[dict[str, Any]]:
    now = utc_now()
    if USE_BLOB:
        user = get_user_by_id(user_id)
        if not user:
            return None
        user["credits_total"] = int(user.get("credits_total", 0)) + int(additional_credits)
        user["updated_at"] = now
        _MEM_USERS[user_id] = user
        _blob_put_json(f"vantage/users/{user_id}.json", user)
        return user

    conn = get_conn()
    try:
        conn.execute(
            "UPDATE users SET credits_total = credits_total + ?, updated_at = ? WHERE id = ?",
            (int(additional_credits), now, user_id),
        )
        conn.commit()
    finally:
        conn.close()
    return get_user_by_id(user_id)


def charge_user_credits_for_run(run_id: str, unlocked_leads_count: int) -> None:
    if unlocked_leads_count <= 0:
        return
    if USE_BLOB:
        run = _MEM_RUNS.get(run_id) or _blob_get_json(f"vantage/runs/{run_id}.json")
        if not run or run.get("credits_charged") or not run.get("user_id"):
            return
        user = get_user_by_id(run["user_id"])
        if user:
            max_unlock = 5 if user.get("plan") == "free_trial" else unlocked_leads_count
            charge = min(unlocked_leads_count, max_unlock)
            user["credits_used"] = int(user.get("credits_used", 0)) + charge
            user["updated_at"] = utc_now()
            _MEM_USERS[user["id"]] = user
            _blob_put_json(f"vantage/users/{user['id']}.json", user)
            run["credits_charged"] = charge
            _MEM_RUNS[run_id] = run
            _blob_put_json(f"vantage/runs/{run_id}.json", run)
        return

    conn = get_conn()
    try:
        row = conn.execute("SELECT user_id, credits_charged FROM runs WHERE id = ?", (run_id,)).fetchone()
        if not row or row["credits_charged"] or not row["user_id"]:
            return
        user_row = conn.execute("SELECT id, plan FROM users WHERE id = ?", (row["user_id"],)).fetchone()
        if not user_row:
            return
        max_unlock = 5 if user_row["plan"] == "free_trial" else unlocked_leads_count
        charge = min(unlocked_leads_count, max_unlock)
        conn.execute(
            "UPDATE users SET credits_used = credits_used + ?, updated_at = ? WHERE id = ?",
            (charge, utc_now(), user_row["id"]),
        )
        conn.execute(
            "UPDATE runs SET credits_charged = ? WHERE id = ?",
            (charge, run_id),
        )
        conn.commit()
    finally:
        conn.close()

"""Data access for Toolyconvert Leads.

MySQL 8.4 is the main database (same setup as Toolyconvert Studio): set
DATABASE_URL to the runtime user's URL. Schema changes are Alembic migrations
(backend/migrations), run separately with the migration user.

Without DATABASE_URL the same tables are created in a local SQLite file
(data/leads.db) so the app still runs with no setup. On Vercel with a Blob
token, the original Blob storage in storage_blob.py is used instead.

Every function takes and returns *public* ids (UUID strings). Internal numeric
ids never leave this module. Datetimes are returned as ISO-8601 UTC strings.
"""

from __future__ import annotations

import hashlib
import hmac
import os
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Optional

from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parent / ".env")

USE_BLOB = bool(os.getenv("BLOB_READ_WRITE_TOKEN") or os.getenv("BLOB_STORE_ID"))

if USE_BLOB:  # pragma: no cover - Vercel only
    from storage_blob import *  # noqa: F401,F403
    from storage_blob import utc_now  # noqa: F401
else:
    import threading
    from datetime import date, timedelta

    from sqlalchemy import String, and_, case, create_engine, delete, event, func, insert, or_, select, update
    from sqlalchemy import text as text_unit
    from sqlalchemy.engine import Engine, RowMapping
    from sqlalchemy.exc import IntegrityError

    from db_schema import (
        activity_events,
        billing_events,
        email_codes,
        mail_log,
        guest_trials,
        http_cache,
        lead_watches,
        rate_slots,
        leads,
        metadata,
        outreach_events,
        payment_orders,
        search_runs,
        users,
    )

    DATABASE_URL = os.getenv("DATABASE_URL", "").strip()
    SQLITE_PATH = Path(__file__).resolve().parent / "data" / "leads.db"

    def _make_engine() -> Engine:
        if DATABASE_URL:
            return create_engine(
                DATABASE_URL,
                pool_pre_ping=True,
                pool_recycle=1800,
                pool_size=int(os.getenv("DB_POOL_SIZE", "5")),
                max_overflow=int(os.getenv("DB_POOL_OVERFLOW", "5")),
            )
        SQLITE_PATH.parent.mkdir(parents=True, exist_ok=True)
        eng = create_engine(f"sqlite:///{SQLITE_PATH}", connect_args={"check_same_thread": False})

        @event.listens_for(eng, "connect")
        def _sqlite_pragmas(dbapi_conn, _record):  # type: ignore[no-untyped-def]
            cur = dbapi_conn.cursor()
            cur.execute("PRAGMA journal_mode=WAL;")
            cur.execute("PRAGMA foreign_keys=ON;")
            cur.close()

        return eng

    engine: Engine = _make_engine()
    IS_MYSQL = engine.dialect.name in ("mysql", "mariadb")

    _STARTED_RUNS: set[str] = set()

    # ------------------------------------------------------------------ helpers

    def utc_now() -> str:
        return datetime.now(timezone.utc).isoformat()

    def _now() -> datetime:
        return datetime.now(timezone.utc).replace(tzinfo=None)

    def _to_dt(value: Any) -> Optional[datetime]:
        """ISO string or datetime -> naive UTC datetime (what DATETIME stores)."""
        if value is None or value == "":
            return None
        if isinstance(value, datetime):
            dt = value
        else:
            try:
                dt = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
            except ValueError:
                return _now()
        if dt.tzinfo is not None:
            dt = dt.astimezone(timezone.utc).replace(tzinfo=None)
        return dt

    def _iso(value: Any) -> Optional[str]:
        if value is None:
            return None
        if isinstance(value, datetime):
            return value.replace(tzinfo=timezone.utc).isoformat()
        return str(value)

    def _clip(table, values: dict[str, Any]) -> dict[str, Any]:  # type: ignore[no-untyped-def]
        """Trim strings to their column length so strict MySQL never rejects a row."""
        out: dict[str, Any] = {}
        for key, val in values.items():
            col = table.c.get(key)
            if col is not None and isinstance(val, str) and isinstance(col.type, String):
                length = getattr(col.type, "length", None)
                if length and len(val) > length:
                    val = val[:length]
            out[key] = val
        return out

    def _new_public_id() -> str:
        return str(uuid.uuid4())

    def _user_pk(conn, public_id: str) -> Optional[int]:  # type: ignore[no-untyped-def]
        if not public_id:
            return None
        return conn.execute(select(users.c.id).where(users.c.public_id == public_id)).scalar()

    def _run_pk(conn, public_id: str) -> Optional[int]:  # type: ignore[no-untyped-def]
        return conn.execute(select(search_runs.c.id).where(search_runs.c.public_id == public_id)).scalar()

    def _lead_pk(conn, public_id: str) -> Optional[int]:  # type: ignore[no-untyped-def]
        return conn.execute(select(leads.c.id).where(leads.c.public_id == public_id)).scalar()

    # ------------------------------------------------------------------ setup

    def init_db() -> None:
        """SQLite fallback: create tables. MySQL: only check migrations ran."""
        if not IS_MYSQL:
            metadata.create_all(engine)
            return
        try:
            with engine.connect() as conn:
                conn.execute(select(func.count()).select_from(users))
        except Exception as exc:  # pragma: no cover - startup guidance
            raise RuntimeError(
                "Database tables are missing. Run the migrations first: "
                "cd backend; .venv/Scripts/python -m alembic upgrade head"
            ) from exc

    def mark_run_started(run_id: str) -> bool:
        """Returns True if this process hasn't started the crawl yet."""
        if run_id in _STARTED_RUNS:
            return False
        _STARTED_RUNS.add(run_id)
        return True

    # ------------------------------------------------------------------ runs

    _RUN_COLS = [
        c for c in search_runs.c if c.name not in ("id", "user_id", "public_id", "request_payload", "watch_id")
    ]

    def _run_select():  # type: ignore[no-untyped-def]
        return select(
            search_runs.c.id.label("_pk"),
            search_runs.c.public_id.label("id"),
            func.coalesce(users.c.public_id, "").label("user_id"),
            lead_watches.c.public_id.label("watch_id"),
            *_RUN_COLS,
        ).select_from(
            search_runs.outerjoin(users, users.c.id == search_runs.c.user_id).outerjoin(
                lead_watches, lead_watches.c.id == search_runs.c.watch_id
            )
        )

    def _hydrate_run(row: RowMapping, lead_count: Optional[int] = None) -> dict[str, Any]:
        d = dict(row)
        d.pop("_pk", None)
        d["logs"] = d.get("logs") or []
        d["require_phone_or_email"] = bool(d.get("require_phone_or_email"))
        d["only_missing_website"] = bool(d.get("only_missing_website"))
        for key in ("created_at", "completed_at", "updated_at"):
            d[key] = _iso(d.get(key))
        if lead_count is not None:
            d["lead_count"] = int(lead_count)
        return d

    def create_run(run_data: dict[str, Any]) -> None:
        now = _now()
        with engine.begin() as conn:
            values = {
                "public_id": run_data["id"],
                "user_id": _user_pk(conn, run_data.get("user_id", "")),
                "category": run_data["category"],
                "custom_keyword": run_data.get("custom_keyword", "") or "",
                "country": run_data["country"],
                "city": run_data["city"],
                "area": run_data.get("area", "") or "",
                "radius_km": run_data.get("radius_km", 6),
                "target_count": run_data.get("target_count", 25),
                "freshness_mode": run_data.get("freshness_mode", "balanced_crawl"),
                "require_phone_or_email": bool(run_data.get("require_phone_or_email")),
                "only_missing_website": bool(run_data.get("only_missing_website")),
                "pitch_goal": run_data["pitch_goal"],
                "sender_name": run_data.get("sender_name", "") or "",
                "sender_company": run_data.get("sender_company", "") or "",
                "resolved_location": run_data.get("resolved_location", "") or "",
                "status": run_data.get("status", "queued"),
                "progress_pct": run_data.get("progress_pct", 0),
                "current_stage": run_data.get("current_stage", "Queued"),
                "logs": run_data.get("logs", []),
                "request_payload": run_data.get("request_payload"),
                "credits_charged": 0,
                "created_at": _to_dt(run_data.get("created_at")) or now,
                "updated_at": now,
            }
            conn.execute(insert(search_runs).values(**_clip(search_runs, values)))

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
        with engine.begin() as conn:
            row = conn.execute(
                select(search_runs.c.id, search_runs.c.logs).where(search_runs.c.public_id == run_id)
            ).first()
            if not row:
                return
            values: dict[str, Any] = {"updated_at": _now()}
            if log_line:
                logs = list(row.logs or [])
                logs.append({"ts": utc_now(), "message": log_line})
                values["logs"] = logs[-80:]
            if status is not None:
                values["status"] = status
            if progress_pct is not None:
                values["progress_pct"] = progress_pct
            if current_stage is not None:
                values["current_stage"] = current_stage
            if resolved_location is not None:
                values["resolved_location"] = resolved_location
            if error_message is not None:
                values["error_message"] = error_message
            if completed_at is not None:
                values["completed_at"] = _to_dt(completed_at)
            conn.execute(update(search_runs).where(search_runs.c.id == row.id).values(**_clip(search_runs, values)))

    def get_run(run_id: str) -> Optional[dict[str, Any]]:
        with engine.connect() as conn:
            row = conn.execute(_run_select().where(search_runs.c.public_id == run_id)).mappings().first()
            if not row:
                return None
            lead_rows = conn.execute(
                _lead_select()
                .where(leads.c.run_id == row["_pk"])
                .order_by(leads.c.lead_score.desc(), leads.c.business_name.asc())
            ).mappings().all()
        run = _hydrate_run(row, lead_count=len(lead_rows))
        run["leads"] = [_hydrate_lead(r) for r in lead_rows]
        return run

    def get_run_request_payload(run_id: str) -> Optional[dict[str, Any]]:
        with engine.connect() as conn:
            return conn.execute(
                select(search_runs.c.request_payload).where(search_runs.c.public_id == run_id)
            ).scalar()

    def list_runs(limit: int = 20, *, user_id: Optional[str] = None) -> list[dict[str, Any]]:
        """Newest runs. With user_id, only that account's runs."""
        lead_count = (
            select(func.count(leads.c.id)).where(leads.c.run_id == search_runs.c.id).scalar_subquery()
        )
        stmt = _run_select().add_columns(lead_count.label("lead_count"))
        if user_id is not None:
            stmt = stmt.where(users.c.public_id == user_id)
        stmt = stmt.order_by(search_runs.c.created_at.desc()).limit(limit)
        with engine.connect() as conn:
            rows = conn.execute(stmt).mappings().all()
        out = []
        for r in rows:
            d = dict(r)
            count = d.pop("lead_count", 0)
            out.append(_hydrate_run(d, lead_count=count))
        return out

    # ------------------------------------------------------------------ leads

    _LEAD_COLS = [c for c in leads.c if c.name not in ("id", "public_id", "run_id")]

    def _lead_select():  # type: ignore[no-untyped-def]
        return select(
            leads.c.id.label("_pk"),
            leads.c.public_id.label("id"),
            search_runs.c.public_id.label("run_id"),
            *_LEAD_COLS,
        ).select_from(leads.join(search_runs, search_runs.c.id == leads.c.run_id))

    def _hydrate_lead(row: RowMapping) -> dict[str, Any]:
        d = dict(row)
        d.pop("_pk", None)
        d["signals"] = d.get("signals") or []
        for key in ("approach_strategy", "personalized_email_body", "personalized_whatsapp", "notes"):
            d[key] = d.get(key) or ""
        for key in ("crawled_at", "last_contacted_at", "created_at", "updated_at"):
            d[key] = _iso(d.get(key))
        d["follow_up_on"] = d["follow_up_on"].isoformat() if d.get("follow_up_on") else None
        return d

    def _lead_values(item: dict[str, Any]) -> dict[str, Any]:
        return {
            "business_name": item["business_name"],
            "category": item["category"],
            "sub_category": item.get("sub_category", "") or "",
            "contact_name": item.get("contact_name", "") or "",
            "phone": item.get("phone", "") or "",
            "whatsapp_number": item.get("whatsapp_number", "") or "",
            "email": item.get("email", "") or "",
            "website": item.get("website", "") or "",
            "address": item.get("address", "") or "",
            "area": item.get("area", "") or "",
            "city": item.get("city", "") or "",
            "country": item.get("country", "") or "",
            "lat": item.get("lat"),
            "lon": item.get("lon"),
            "opening_hours": item.get("opening_hours", "") or "",
            "instagram": item.get("instagram", "") or "",
            "linkedin": item.get("linkedin", "") or "",
            "facebook": item.get("facebook", "") or "",
            "lead_score": int(item.get("lead_score", 50) or 0),
            "signals": item.get("signals", []) or [],
            "approach_strategy": item.get("approach_strategy", "") or "",
            "recommended_channel": item.get("recommended_channel", "email") or "email",
            "personalized_email_subject": item.get("personalized_email_subject", "") or "",
            "personalized_email_body": item.get("personalized_email_body", "") or "",
            "personalized_whatsapp": item.get("personalized_whatsapp", "") or "",
            "status": item.get("status", "new") or "new",
            "notes": item.get("notes", "") or "",
            "source": item.get("source", "Public Business Directory") or "Public Business Directory",
            "crawled_at": _to_dt(item.get("crawled_at")) or _now(),
            "last_contacted_at": _to_dt(item.get("last_contacted_at")),
            "site_audit": item.get("site_audit") or None,
        }

    def insert_leads(items: list[dict[str, Any]]) -> None:
        if not items:
            return
        now = _now()
        with engine.begin() as conn:
            run_pks: dict[str, Optional[int]] = {}
            for item in items:
                run_public = item["run_id"]
                if run_public not in run_pks:
                    run_pks[run_public] = _run_pk(conn, run_public)
                run_pk = run_pks[run_public]
                if run_pk is None:
                    continue
                values = _clip(leads, _lead_values(item))
                existing = _lead_pk(conn, item["id"])
                if existing:
                    conn.execute(update(leads).where(leads.c.id == existing).values(**values, updated_at=now))
                else:
                    conn.execute(
                        insert(leads).values(
                            public_id=item["id"], run_id=run_pk, created_at=now, updated_at=now, **values
                        )
                    )

    def get_lead(lead_id: str) -> Optional[dict[str, Any]]:
        with engine.connect() as conn:
            row = conn.execute(_lead_select().where(leads.c.public_id == lead_id)).mappings().first()
            if not row:
                return None
            lead = _hydrate_lead(row)
            events = conn.execute(
                select(
                    outreach_events.c.id,
                    outreach_events.c.channel,
                    outreach_events.c.recipient,
                    outreach_events.c.subject,
                    outreach_events.c.message,
                    outreach_events.c.created_at,
                )
                .where(outreach_events.c.lead_id == row["_pk"])
                .order_by(outreach_events.c.created_at.desc())
            ).mappings().all()
            lead["outreach_events"] = [
                {**dict(e), "lead_id": lead_id, "created_at": _iso(e["created_at"])} for e in events
            ]
            run_row = conn.execute(
                select(
                    search_runs.c.public_id.label("id"),
                    search_runs.c.category,
                    search_runs.c.city,
                    search_runs.c.country,
                    search_runs.c.pitch_goal,
                    search_runs.c.sender_name,
                    search_runs.c.sender_company,
                    func.coalesce(users.c.public_id, "").label("user_id"),
                )
                .select_from(search_runs.outerjoin(users, users.c.id == search_runs.c.user_id))
                .where(search_runs.c.public_id == lead["run_id"])
            ).mappings().first()
            if run_row:
                lead["run_context"] = dict(run_row)
        return lead

    _LEAD_EDITABLE = {
        "status",
        "contact_name",
        "email",
        "phone",
        "notes",
        "personalized_email_subject",
        "personalized_email_body",
        "personalized_whatsapp",
    }

    # What a fresh look at the website may change. Never from the visitor's own request.
    _LEAD_CHECKED = {
        "website",
        "whatsapp_number",
        "instagram",
        "linkedin",
        "facebook",
        "lead_score",
        "signals",
        "approach_strategy",
        "recommended_channel",
        "site_audit",
    }

    def update_lead(
        lead_id: str, updates: dict[str, Any], *, checked: Optional[dict[str, Any]] = None
    ) -> Optional[dict[str, Any]]:
        clean = {k: v for k, v in updates.items() if k in _LEAD_EDITABLE and v is not None}
        clean.update({k: v for k, v in (checked or {}).items() if k in _LEAD_CHECKED})
        if "follow_up_on" in updates:  # an empty date clears the reminder
            clean["follow_up_on"] = date.fromisoformat(updates["follow_up_on"]) if updates["follow_up_on"] else None
        elif clean.get("status") in ("won", "archived"):
            clean["follow_up_on"] = None
        if clean:
            with engine.begin() as conn:
                conn.execute(
                    update(leads)
                    .where(leads.c.public_id == lead_id)
                    .values(**_clip(leads, clean), updated_at=_now())
                )
        return get_lead(lead_id)

    def log_outreach(
        lead_id: str,
        *,
        channel: str,
        recipient: str,
        subject: str,
        message: str,
    ) -> Optional[dict[str, Any]]:
        now = _now()
        with engine.begin() as conn:
            pk = _lead_pk(conn, lead_id)
            if pk is None:
                return None
            conn.execute(
                insert(outreach_events).values(
                    **_clip(
                        outreach_events,
                        {
                            "lead_id": pk,
                            "channel": channel,
                            "recipient": recipient,
                            "subject": subject or "",
                            "message": message,
                            "created_at": now,
                        },
                    )
                )
            )
            conn.execute(
                update(leads)
                .where(leads.c.id == pk)
                .values(
                    status=case(
                        (leads.c.status.in_(("replied", "proposal", "won")), leads.c.status), else_="contacted"
                    ),
                    # Remind in 3 days, unless the customer already chose a date that is still ahead.
                    follow_up_on=case(
                        (leads.c.status == "won", None),
                        (leads.c.follow_up_on > now.date(), leads.c.follow_up_on),
                        else_=now.date() + timedelta(days=3),
                    ),
                    last_contacted_at=now,
                    updated_at=now,
                )
            )
        return get_lead(lead_id)

    def get_existing_business_names(user_id: Optional[str] = None) -> set[str]:
        """Lower-cased business names this account already has (empty for guests)."""
        if not user_id:
            return set()
        stmt = (
            select(func.lower(leads.c.business_name))
            .distinct()
            .select_from(
                leads.join(search_runs, search_runs.c.id == leads.c.run_id).join(
                    users, users.c.id == search_runs.c.user_id
                )
            )
            .where(users.c.public_id == user_id)
        )
        with engine.connect() as conn:
            return {r[0] for r in conn.execute(stmt) if r[0]}

    def bulk_update_lead_status(lead_ids: list[str], status: str) -> int:
        if not lead_ids:
            return 0
        with engine.begin() as conn:
            res = conn.execute(
                update(leads)
                .where(leads.c.public_id.in_(lead_ids))
                .values(
                    status=status,
                    updated_at=_now(),
                    **({"follow_up_on": None} if status in ("won", "archived") else {}),
                )
            )
            return int(res.rowcount or 0)

    def _own_leads():  # type: ignore[no-untyped-def]
        return leads.join(search_runs, search_runs.c.id == leads.c.run_id).join(
            users, users.c.id == search_runs.c.user_id
        )

    def follow_ups_due(user_id: str) -> int:
        with engine.connect() as conn:
            return int(
                conn.execute(
                    select(func.count())
                    .select_from(_own_leads())
                    .where(and_(users.c.public_id == user_id, leads.c.follow_up_on <= _now().date()))
                ).scalar()
                or 0
            )

    def get_pipeline(user_id: str) -> dict[str, Any]:
        """The account's leads by stage, everything to follow up, and messages opened lately."""
        mine = users.c.public_id == user_id
        with engine.connect() as conn:
            counts = dict(
                conn.execute(
                    select(leads.c.status, func.count()).select_from(_own_leads()).where(mine).group_by(leads.c.status)
                ).all()
            )
            rows = conn.execute(
                select(
                    leads.c.public_id.label("id"),
                    search_runs.c.public_id.label("run_id"),
                    leads.c.business_name,
                    leads.c.sub_category,
                    leads.c.category,
                    leads.c.city,
                    leads.c.phone,
                    leads.c.email,
                    leads.c.status,
                    leads.c.notes,
                    leads.c.follow_up_on,
                    leads.c.last_contacted_at,
                )
                .select_from(_own_leads())
                .where(and_(mine, leads.c.follow_up_on.is_not(None)))
                .order_by(leads.c.follow_up_on.asc(), leads.c.business_name.asc())
                .limit(300)
            ).mappings().all()
            messages = conn.execute(
                select(func.count(), func.count(func.distinct(outreach_events.c.lead_id)))
                .select_from(_own_leads().join(outreach_events, outreach_events.c.lead_id == leads.c.id))
                .where(and_(mine, outreach_events.c.created_at >= _now() - timedelta(days=30)))
            ).one()
        return {
            "counts": {k: int(v) for k, v in counts.items()},
            "follow_ups": [
                {
                    **dict(r),
                    "notes": r["notes"] or "",
                    "follow_up_on": r["follow_up_on"].isoformat(),
                    "last_contacted_at": _iso(r["last_contacted_at"]),
                }
                for r in rows
            ],
            "messages_30d": int(messages[0]),
            "businesses_messaged_30d": int(messages[1]),
        }

    def get_usage_stats() -> dict[str, int]:
        with engine.connect() as conn:
            total_leads = conn.execute(select(func.count()).select_from(leads)).scalar() or 0
            total_runs = (
                conn.execute(
                    select(func.count()).select_from(search_runs).where(search_runs.c.status == "completed")
                ).scalar()
                or 0
            )
            total_outreach = conn.execute(select(func.count()).select_from(outreach_events)).scalar() or 0
        return {
            "total_leads": int(total_leads),
            "total_runs": int(total_runs),
            "total_outreach": int(total_outreach),
        }

    # ------------------------------------------------------------------ users

    _USER_COLS = [c for c in users.c if c.name not in ("id", "public_id")]

    def _user_dict(row: Optional[RowMapping]) -> Optional[dict[str, Any]]:
        if not row:
            return None
        d = dict(row)
        for k in ("created_at", "updated_at", "last_login_at", "last_seen_at", "email_verified_at", "recovery_key_created_at"):
            d[k] = _iso(d.get(k))
        return d

    def _user_select():  # type: ignore[no-untyped-def]
        return select(users.c.public_id.label("id"), *_USER_COLS)

    def create_user(user_data: dict[str, Any]) -> dict[str, Any]:
        now = _now()
        values = {
            "public_id": user_data["id"],
            "name": user_data["name"],
            "company": user_data.get("company", "") or "",
            "email": user_data["email"].strip().lower(),
            "password_hash": user_data["password_hash"],
            "plan": user_data.get("plan", "free_trial"),
            "credits_total": int(user_data.get("credits_total", 25)),
            "credits_used": int(user_data.get("credits_used", 0)),
            "billing_status": user_data.get("billing_status", "trial"),
            "created_at": now,
            "updated_at": now,
        }
        with engine.begin() as conn:
            conn.execute(insert(users).values(**_clip(users, values)))
        return get_user_by_id(user_data["id"])  # type: ignore[return-value]

    def get_user_by_id(user_id: str) -> Optional[dict[str, Any]]:
        if not user_id:
            return None
        with engine.connect() as conn:
            return _user_dict(conn.execute(_user_select().where(users.c.public_id == user_id)).mappings().first())

    def get_user_by_email(email: str) -> Optional[dict[str, Any]]:
        norm = (email or "").strip().lower()
        if not norm:
            return None
        with engine.connect() as conn:
            return _user_dict(conn.execute(_user_select().where(users.c.email == norm)).mappings().first())

    def get_user_by_google(sub: str) -> Optional[dict[str, Any]]:
        with engine.connect() as conn:
            return _user_dict(conn.execute(_user_select().where(users.c.google_sub == sub)).mappings().first())

    def link_google(user_id: str, sub: str, *, drop_password: bool) -> None:
        """Google proved the address. drop_password also signs out every device: whoever set that
        password never proved the inbox was theirs."""
        values: dict[str, Any] = {
            "google_sub": sub,
            "email_verified_at": func.coalesce(users.c.email_verified_at, _now()),
            "updated_at": _now(),
        }
        if drop_password:
            values |= {"password_hash": "", "recovery_key_hash": None, "recovery_key_created_at": None, "auth_version": users.c.auth_version + 1}
        with engine.begin() as conn:
            conn.execute(update(users).where(users.c.public_id == user_id).values(**values))

    def has_same_inbox(email: str) -> bool:
        """True when an account uses this inbox in another spelling (dots or +tags)."""
        from signup_guard import same_inbox

        wanted = same_inbox(email)
        local, _, domain = wanted.partition("@")
        domains = ("gmail.com", "googlemail.com") if domain == "gmail.com" else (domain,)
        like = [users.c.email.startswith(local[0], autoescape=True) & users.c.email.endswith(f"@{d}", autoescape=True) for d in domains]
        with engine.connect() as conn:
            return any(same_inbox(e) == wanted for e in conn.execute(select(users.c.email).where(or_(*like))).scalars())

    def signups_today(ip_hash: str) -> int:
        with engine.connect() as conn:
            return int(
                conn.execute(
                    select(func.count()).where(
                        and_(
                            activity_events.c.event_type == "signup",
                            activity_events.c.ip_hash == ip_hash,
                            activity_events.c.created_at > _now() - timedelta(days=1),
                        )
                    )
                ).scalar()
                or 0
            )

    def update_user_plan_and_credits(
        user_id: str,
        *,
        plan: str,
        credits_total: int,
        reset_used: bool = True,
        billing_status: str = "beta_activated",
    ) -> Optional[dict[str, Any]]:
        values: dict[str, Any] = {
            "plan": plan,
            "credits_total": int(credits_total),
            "billing_status": billing_status,
            "updated_at": _now(),
        }
        if reset_used:
            values["credits_used"] = 0
        with engine.begin() as conn:
            conn.execute(update(users).where(users.c.public_id == user_id).values(**values))
        return get_user_by_id(user_id)

    def grant_user_credits(user_id: str, additional_credits: int) -> Optional[dict[str, Any]]:
        with engine.begin() as conn:
            conn.execute(
                update(users)
                .where(users.c.public_id == user_id)
                .values(credits_total=users.c.credits_total + int(additional_credits), updated_at=_now())
            )
        return get_user_by_id(user_id)

    def charge_user_credits_for_run(run_id: str, unlocked_leads_count: int) -> None:
        """Charge the run's owner once, for the leads they can see in full."""
        if unlocked_leads_count <= 0:
            return
        from auth import PLAN_CONFIGS  # local import: auth imports nothing from here

        with engine.begin() as conn:
            row = conn.execute(
                select(search_runs.c.id, search_runs.c.credits_charged, users.c.id.label("uid"), users.c.plan)
                .select_from(search_runs.join(users, users.c.id == search_runs.c.user_id))
                .where(search_runs.c.public_id == run_id)
                .with_for_update()
            ).first()
            if not row or row.credits_charged:
                return
            cfg = PLAN_CONFIGS.get(row.plan, PLAN_CONFIGS["free_trial"])
            charge = min(unlocked_leads_count, int(cfg["unlocked_per_run"]))
            conn.execute(
                update(users)
                .where(users.c.id == row.uid)
                .values(credits_used=users.c.credits_used + charge, updated_at=_now())
            )
            conn.execute(update(search_runs).where(search_runs.c.id == row.id).values(credits_charged=charge))

    # ------------------------------------------------------------------ guest trial

    def hash_ip(ip: str) -> str:
        """HMAC of the visitor's IP: lets us count one free try without storing the IP."""
        secret = (os.getenv("IP_HASH_SECRET") or os.getenv("AUTH_SECRET") or "leadgen-local-ip-secret").encode()
        return hmac.new(secret, (ip or "unknown").encode("utf-8"), hashlib.sha256).hexdigest()

    def guest_trial_used(ip_hash: str) -> bool:
        with engine.connect() as conn:
            return bool(
                conn.execute(select(guest_trials.c.id).where(guest_trials.c.ip_hash == ip_hash)).first()
            )

    def claim_guest_trial(ip_hash: str, run_id: str) -> bool:
        """Records the guest's one free search. False if this visitor already used it."""
        with engine.begin() as conn:
            try:
                conn.execute(
                    insert(guest_trials).values(ip_hash=ip_hash, run_id=_run_pk(conn, run_id), created_at=_now())
                )
            except IntegrityError:
                return False
        return True

    def run_guest_ip_hash(run_id: str) -> Optional[str]:
        """The visitor hash that owns a guest run, if it is one."""
        with engine.connect() as conn:
            return conn.execute(
                select(guest_trials.c.ip_hash)
                .select_from(guest_trials.join(search_runs, search_runs.c.id == guest_trials.c.run_id))
                .where(search_runs.c.public_id == run_id)
            ).scalar()

    def guest_run_id(ip_hash: str) -> Optional[str]:
        """The public id of the free search this visitor ran, if any."""
        with engine.connect() as conn:
            return conn.execute(
                select(search_runs.c.public_id)
                .select_from(guest_trials.join(search_runs, search_runs.c.id == guest_trials.c.run_id))
                .where(guest_trials.c.ip_hash == ip_hash)
            ).scalar()

    def run_owner_id(run_id: str) -> str:
        """Public id of the account that owns a run ("" for guest runs)."""
        with engine.connect() as conn:
            return (
                conn.execute(
                    select(users.c.public_id)
                    .select_from(search_runs.join(users, users.c.id == search_runs.c.user_id))
                    .where(search_runs.c.public_id == run_id)
                ).scalar()
                or ""
            )

    def delete_run(run_id: str) -> None:
        with engine.begin() as conn:
            conn.execute(delete(search_runs).where(search_runs.c.public_id == run_id))

    # ------------------------------------------------------------------ payments

    def create_payment_order(
        *,
        user_id: str,
        pack_id: str,
        credits: int,
        amount: int,
        currency: str,
        razorpay_order_id: str,
        is_test: bool,
    ) -> str:
        now = _now()
        public_id = _new_public_id()
        with engine.begin() as conn:
            conn.execute(
                insert(payment_orders).values(
                    public_id=public_id,
                    user_id=_user_pk(conn, user_id),
                    pack_id=pack_id,
                    credits=credits,
                    amount=amount,
                    currency=currency,
                    razorpay_order_id=razorpay_order_id,
                    status="created",
                    is_test=is_test,
                    created_at=now,
                    updated_at=now,
                )
            )
        return public_id

    def get_payment_order(razorpay_order_id: str) -> Optional[dict[str, Any]]:
        with engine.connect() as conn:
            row = conn.execute(
                select(
                    payment_orders.c.public_id.label("id"),
                    users.c.public_id.label("user_id"),
                    payment_orders.c.pack_id,
                    payment_orders.c.credits,
                    payment_orders.c.amount,
                    payment_orders.c.currency,
                    payment_orders.c.razorpay_order_id,
                    payment_orders.c.razorpay_payment_id,
                    payment_orders.c.status,
                    payment_orders.c.is_test,
                    payment_orders.c.created_at,
                    payment_orders.c.paid_at,
                )
                .select_from(payment_orders.join(users, users.c.id == payment_orders.c.user_id))
                .where(payment_orders.c.razorpay_order_id == razorpay_order_id)
            ).mappings().first()
        if not row:
            return None
        d = dict(row)
        d["created_at"] = _iso(d["created_at"])
        d["paid_at"] = _iso(d["paid_at"])
        return d

    def mark_order_paid(razorpay_order_id: str, razorpay_payment_id: str) -> bool:
        """Marks the order paid and adds its credits, exactly once.

        Returns True only for the call that actually added the credits, so the
        Checkout callback and the webhook can both call it safely.
        """
        now = _now()
        with engine.begin() as conn:
            row = conn.execute(
                select(payment_orders.c.id, payment_orders.c.user_id, payment_orders.c.credits, payment_orders.c.status)
                .where(payment_orders.c.razorpay_order_id == razorpay_order_id)
                .with_for_update()
            ).first()
            if not row or row.status == "paid":
                return False
            conn.execute(
                update(payment_orders)
                .where(payment_orders.c.id == row.id)
                .values(status="paid", razorpay_payment_id=razorpay_payment_id, paid_at=now, updated_at=now)
            )
            # A paid pack also lifts the account off the free trial (full contact
            # details, Excel export, deep scan).
            conn.execute(
                update(users)
                .where(users.c.id == row.user_id)
                .values(
                    credits_total=users.c.credits_total + row.credits,
                    plan=case((users.c.plan == "free_trial", "credits"), else_=users.c.plan),
                    billing_status="paid",
                    updated_at=now,
                )
            )
        return True

    def mark_order_failed(razorpay_order_id: str) -> None:
        with engine.begin() as conn:
            conn.execute(
                update(payment_orders)
                .where(and_(payment_orders.c.razorpay_order_id == razorpay_order_id, payment_orders.c.status == "created"))
                .values(status="failed", updated_at=_now())
            )

    def list_payment_orders(user_id: str, limit: int = 20) -> list[dict[str, Any]]:
        with engine.connect() as conn:
            rows = conn.execute(
                select(
                    payment_orders.c.public_id.label("id"),
                    payment_orders.c.pack_id,
                    payment_orders.c.credits,
                    payment_orders.c.amount,
                    payment_orders.c.currency,
                    payment_orders.c.status,
                    payment_orders.c.razorpay_payment_id,
                    payment_orders.c.created_at,
                    payment_orders.c.paid_at,
                )
                .select_from(payment_orders.join(users, users.c.id == payment_orders.c.user_id))
                .where(and_(users.c.public_id == user_id, or_(payment_orders.c.status == "paid", payment_orders.c.status == "failed")))
                .order_by(payment_orders.c.created_at.desc())
                .limit(limit)
            ).mappings().all()
        return [{**dict(r), "created_at": _iso(r["created_at"]), "paid_at": _iso(r["paid_at"])} for r in rows]

    def record_billing_event(event_id: str, event_type: str, payload: dict[str, Any]) -> bool:
        """False if this webhook delivery was already processed."""
        with engine.begin() as conn:
            try:
                conn.execute(
                    insert(billing_events).values(
                        **_clip(
                            billing_events,
                            {"event_id": event_id, "event_type": event_type, "payload": payload, "created_at": _now()},
                        )
                    )
                )
            except IntegrityError:
                return False
        return True

    # ------------------------------------------------------------------ cache + rate slots

    def cache_get(cache_key: str) -> Any:
        with engine.connect() as conn:
            row = conn.execute(
                select(http_cache.c.payload).where(
                    and_(http_cache.c.cache_key == cache_key, http_cache.c.expires_at > _now())
                )
            ).first()
        return row[0] if row else None

    def cache_put(cache_key: str, service: str, payload: Any, ttl_seconds: int) -> None:
        now = _now()
        values = {
            "service": service,
            "payload": payload,
            "expires_at": now + timedelta(seconds=ttl_seconds),
            "created_at": now,
        }
        with engine.begin() as conn:
            updated = conn.execute(update(http_cache).where(http_cache.c.cache_key == cache_key).values(**values))
            if not updated.rowcount:
                try:
                    conn.execute(insert(http_cache).values(cache_key=cache_key, **values))
                except IntegrityError:
                    pass

    def purge_expired_cache() -> int:
        with engine.begin() as conn:
            return int(conn.execute(delete(http_cache).where(http_cache.c.expires_at <= _now())).rowcount or 0)

    _SLOT_LOCK = threading.Lock()

    def reserve_rate_slot(service: str, interval_seconds: float) -> float:
        """Books the next request slot for a service; returns seconds to wait.

        The row lock makes this safe across processes (API and workers), so the
        services together never exceed one request per interval.
        """
        interval = timedelta(seconds=interval_seconds)
        with _SLOT_LOCK, engine.begin() as conn:
            now = _now()
            row = conn.execute(
                select(rate_slots.c.next_at).where(rate_slots.c.service == service).with_for_update()
            ).first()
            if row is None:
                try:
                    conn.execute(insert(rate_slots).values(service=service, next_at=now + interval))
                    return 0.0
                except IntegrityError:
                    row = conn.execute(
                        select(rate_slots.c.next_at).where(rate_slots.c.service == service).with_for_update()
                    ).first()
            slot = max(now, row.next_at)
            conn.execute(update(rate_slots).where(rate_slots.c.service == service).values(next_at=slot + interval))
            return max(0.0, (slot - now).total_seconds())

    # ------------------------------------------------------------------ job queue

    LOCK_SECONDS = int(os.getenv("WORKER_LOCK_SECONDS", "300"))
    MAX_ATTEMPTS = 2

    def claim_next_run(worker_id: str) -> Optional[str]:
        """Atomically takes the oldest queued search for this worker."""
        now = _now()
        with engine.begin() as conn:
            stmt = (
                select(search_runs.c.id, search_runs.c.public_id)
                .where(
                    and_(
                        search_runs.c.status == "queued",
                        or_(search_runs.c.run_after.is_(None), search_runs.c.run_after <= now),
                    )
                )
                .order_by(search_runs.c.created_at)
                .limit(1)
            )
            stmt = stmt.with_for_update(skip_locked=True) if IS_MYSQL else stmt
            row = conn.execute(stmt).first()
            if not row:
                return None
            res = conn.execute(
                update(search_runs)
                .where(and_(search_runs.c.id == row.id, search_runs.c.status == "queued"))
                .values(
                    status="running",
                    locked_by=worker_id,
                    locked_until=now + timedelta(seconds=LOCK_SECONDS),
                    started_at=now,
                    attempts=search_runs.c.attempts + 1,
                    updated_at=now,
                )
            )
            return row.public_id if res.rowcount else None

    def heartbeat_run(run_id: str, worker_id: str) -> None:
        with engine.begin() as conn:
            conn.execute(
                update(search_runs)
                .where(and_(search_runs.c.public_id == run_id, search_runs.c.locked_by == worker_id))
                .values(locked_until=_now() + timedelta(seconds=LOCK_SECONDS))
            )

    def release_run(run_id: str) -> None:
        with engine.begin() as conn:
            conn.execute(
                update(search_runs)
                .where(search_runs.c.public_id == run_id)
                .values(locked_by=None, locked_until=None)
            )

    def recover_stale_runs() -> int:
        """Searches whose worker died: retry once, then mark failed."""
        now = _now()
        with engine.begin() as conn:
            stale = conn.execute(
                select(search_runs.c.id, search_runs.c.attempts).where(
                    and_(search_runs.c.status == "running", search_runs.c.locked_until < now)
                )
            ).all()
            for row in stale:
                if row.attempts < MAX_ATTEMPTS:
                    values = {"status": "queued", "run_after": now, "current_stage": "Retrying after an interruption"}
                else:
                    values = {
                        "status": "failed",
                        "progress_pct": 100,
                        "current_stage": "Stopped",
                        "error_message": "The search was interrupted. No credits were charged; please try again.",
                        "completed_at": now,
                    }
                conn.execute(
                    update(search_runs)
                    .where(search_runs.c.id == row.id)
                    .values(locked_by=None, locked_until=None, updated_at=now, **values)
                )
            return len(stale)

    def queue_position(run_id: str) -> int:
        """How many searches are ahead of this one (0 = next / running)."""
        with engine.connect() as conn:
            created = conn.execute(
                select(search_runs.c.created_at).where(search_runs.c.public_id == run_id)
            ).scalar()
            if created is None:
                return 0
            return int(
                conn.execute(
                    select(func.count())
                    .select_from(search_runs)
                    .where(and_(search_runs.c.status == "queued", search_runs.c.created_at < created))
                ).scalar()
                or 0
            )

    # ------------------------------------------------------------------ activity + admin

    def log_activity(
        event_type: str,
        *,
        user_id: Optional[str] = None,
        actor_id: Optional[str] = None,
        detail: Optional[dict[str, Any]] = None,
        ip_hash: Optional[str] = None,
    ) -> None:
        """Best effort: a logging failure must never break the user's request."""
        try:
            with engine.begin() as conn:
                conn.execute(
                    insert(activity_events).values(
                        user_id=_user_pk(conn, user_id) if user_id else None,
                        actor_user_id=_user_pk(conn, actor_id) if actor_id else None,
                        event_type=event_type[:48],
                        detail=detail or None,
                        ip_hash=ip_hash,
                        created_at=_now(),
                    )
                )
        except Exception:  # noqa: BLE001
            pass

    def record_login(user_id: str) -> None:
        now = _now()
        with engine.begin() as conn:
            conn.execute(
                update(users).where(users.c.public_id == user_id).values(last_login_at=now, last_seen_at=now)
            )

    _SEEN: dict[str, datetime] = {}

    def touch_last_seen(user_id: str) -> None:
        """At most one write per user every 5 minutes."""
        now = _now()
        if user_id in _SEEN and (now - _SEEN[user_id]).total_seconds() < 300:
            return
        _SEEN[user_id] = now
        with engine.begin() as conn:
            conn.execute(update(users).where(users.c.public_id == user_id).values(last_seen_at=now))

    def set_user_status(user_id: str, status: str, reason: str = "") -> Optional[dict[str, Any]]:
        with engine.begin() as conn:
            conn.execute(
                update(users)
                .where(users.c.public_id == user_id)
                .values(status=status, suspended_reason=(reason or None) if status == "suspended" else None, updated_at=_now())
            )
        return get_user_by_id(user_id)

    def set_user_role(user_id: str, role: str) -> None:
        with engine.begin() as conn:
            conn.execute(update(users).where(users.c.public_id == user_id).values(role=role, updated_at=_now()))

    def adjust_user_credits(user_id: str, delta: int) -> Optional[dict[str, Any]]:
        """Admin credit change; never lets the balance go below what is already used."""
        with engine.begin() as conn:
            row = conn.execute(
                select(users.c.credits_total, users.c.credits_used).where(users.c.public_id == user_id).with_for_update()
            ).first()
            if not row:
                return None
            new_total = max(int(row.credits_used), int(row.credits_total) + int(delta))
            conn.execute(
                update(users).where(users.c.public_id == user_id).values(credits_total=new_total, updated_at=_now())
            )
        return get_user_by_id(user_id)

    def _paid_totals(conn, where=None) -> dict[str, float]:  # type: ignore[no-untyped-def]
        stmt = (
            select(payment_orders.c.currency, func.sum(payment_orders.c.amount))
            .where(and_(payment_orders.c.status == "paid", payment_orders.c.is_test.is_(False)))
            .group_by(payment_orders.c.currency)
        )
        if where is not None:
            stmt = stmt.where(where)
        return {cur: round(int(total or 0) / 100, 2) for cur, total in conn.execute(stmt).all()}

    def admin_overview() -> dict[str, Any]:
        now = _now()
        day, week, month = now - timedelta(days=1), now - timedelta(days=7), now - timedelta(days=30)

        def count(conn, table, *conds):  # type: ignore[no-untyped-def]
            stmt = select(func.count()).select_from(table)
            if conds:
                stmt = stmt.where(and_(*conds))
            return int(conn.execute(stmt).scalar() or 0)

        with engine.connect() as conn:
            runs = search_runs.c
            return {
                "users": {
                    "total": count(conn, users),
                    "new_24h": count(conn, users, users.c.created_at >= day),
                    "new_7d": count(conn, users, users.c.created_at >= week),
                    "active_7d": count(conn, users, users.c.last_seen_at >= week),
                    "paying": int(
                        conn.execute(
                            select(func.count(func.distinct(payment_orders.c.user_id))).where(
                                and_(payment_orders.c.status == "paid", payment_orders.c.is_test.is_(False))
                            )
                        ).scalar()
                        or 0
                    ),
                    "suspended": count(conn, users, users.c.status == "suspended"),
                },
                "searches": {
                    "last_24h": count(conn, search_runs, runs.created_at >= day),
                    "last_7d": count(conn, search_runs, runs.created_at >= week),
                    "guest_7d": count(conn, search_runs, runs.created_at >= week, runs.user_id.is_(None)),
                    "failed_7d": count(conn, search_runs, runs.created_at >= week, runs.status == "failed"),
                    "queued_now": count(conn, search_runs, runs.status == "queued"),
                    "running_now": count(conn, search_runs, runs.status == "running"),
                    "avg_seconds_7d": round(
                        float(
                            conn.execute(
                                select(func.avg(func.timestampdiff(text_unit("SECOND"), runs.started_at, runs.completed_at)))
                                .where(and_(runs.created_at >= week, runs.status == "completed", runs.started_at.is_not(None)))
                            ).scalar()
                            or 0
                        ),
                        1,
                    )
                    if IS_MYSQL
                    else 0,
                    "leads_found_7d": int(
                        conn.execute(
                            select(func.count())
                            .select_from(leads.join(search_runs, search_runs.c.id == leads.c.run_id))
                            .where(runs.created_at >= week)
                        ).scalar()
                        or 0
                    ),
                },
                "revenue": {
                    "last_30d": _paid_totals(conn, payment_orders.c.paid_at >= month),
                    "all_time": _paid_totals(conn),
                    "orders_paid_30d": count(
                        conn,
                        payment_orders,
                        payment_orders.c.status == "paid",
                        payment_orders.c.is_test.is_(False),
                        payment_orders.c.paid_at >= month,
                    ),
                    "test_orders_paid": count(conn, payment_orders, payment_orders.c.status == "paid", payment_orders.c.is_test.is_(True)),
                },
                "credits": {
                    "granted": int(conn.execute(select(func.coalesce(func.sum(users.c.credits_total), 0))).scalar() or 0),
                    "used": int(conn.execute(select(func.coalesce(func.sum(users.c.credits_used), 0))).scalar() or 0),
                },
            }

    def admin_list_users(q: str = "", limit: int = 50, offset: int = 0) -> dict[str, Any]:
        run_counts = (
            select(search_runs.c.user_id, func.count().label("searches"), func.max(search_runs.c.created_at).label("last_search_at"))
            .group_by(search_runs.c.user_id)
            .subquery()
        )
        paid = (
            select(payment_orders.c.user_id, func.count().label("paid_orders"))
            .where(and_(payment_orders.c.status == "paid", payment_orders.c.is_test.is_(False)))
            .group_by(payment_orders.c.user_id)
            .subquery()
        )
        cond = None
        if q.strip():
            like = f"%{q.strip().lower()}%"
            cond = or_(func.lower(users.c.email).like(like), func.lower(users.c.name).like(like), func.lower(users.c.company).like(like))
        stmt = (
            select(
                users.c.public_id.label("id"),
                users.c.name,
                users.c.company,
                users.c.email,
                users.c.plan,
                users.c.role,
                users.c.status,
                users.c.credits_total,
                users.c.credits_used,
                users.c.billing_status,
                users.c.created_at,
                users.c.last_seen_at,
                func.coalesce(run_counts.c.searches, 0).label("searches"),
                run_counts.c.last_search_at,
                func.coalesce(paid.c.paid_orders, 0).label("paid_orders"),
            )
            .select_from(
                users.outerjoin(run_counts, run_counts.c.user_id == users.c.id).outerjoin(paid, paid.c.user_id == users.c.id)
            )
            .order_by(users.c.created_at.desc())
            .limit(max(1, min(limit, 200)))
            .offset(max(0, offset))
        )
        total_stmt = select(func.count()).select_from(users)
        if cond is not None:
            stmt, total_stmt = stmt.where(cond), total_stmt.where(cond)
        with engine.connect() as conn:
            rows = [dict(r) for r in conn.execute(stmt).mappings().all()]
            total = int(conn.execute(total_stmt).scalar() or 0)
        for r in rows:
            for k in ("created_at", "last_seen_at", "last_search_at"):
                r[k] = _iso(r.get(k))
        return {"users": rows, "total": total}

    def _events_select():  # type: ignore[no-untyped-def]
        actor = users.alias("actor")
        subject = users.alias("subject")
        return select(
            activity_events.c.id,
            activity_events.c.event_type,
            activity_events.c.detail,
            activity_events.c.created_at,
            subject.c.public_id.label("user_id"),
            subject.c.email.label("user_email"),
            actor.c.email.label("actor_email"),
        ).select_from(
            activity_events.outerjoin(subject, subject.c.id == activity_events.c.user_id).outerjoin(
                actor, actor.c.id == activity_events.c.actor_user_id
            )
        ), subject

    def admin_activity(limit: int = 100, event_type: str = "", user_id: str = "") -> list[dict[str, Any]]:
        stmt, subject = _events_select()
        if event_type:
            stmt = stmt.where(activity_events.c.event_type == event_type)
        if user_id:
            stmt = stmt.where(subject.c.public_id == user_id)
        stmt = stmt.order_by(activity_events.c.id.desc()).limit(max(1, min(limit, 500)))
        with engine.connect() as conn:
            rows = [dict(r) for r in conn.execute(stmt).mappings().all()]
        for r in rows:
            r["created_at"] = _iso(r["created_at"])
        return rows

    def admin_list_runs(limit: int = 100, status: str = "", user_id: str = "") -> list[dict[str, Any]]:
        lead_counts = select(leads.c.run_id, func.count().label("lead_count")).group_by(leads.c.run_id).subquery()
        stmt = (
            select(
                search_runs.c.public_id.label("id"),
                search_runs.c.category,
                search_runs.c.custom_keyword,
                search_runs.c.city,
                search_runs.c.area,
                search_runs.c.country,
                search_runs.c.target_count,
                search_runs.c.freshness_mode,
                search_runs.c.status,
                search_runs.c.error_message,
                search_runs.c.credits_charged,
                search_runs.c.attempts,
                search_runs.c.created_at,
                search_runs.c.started_at,
                search_runs.c.completed_at,
                users.c.public_id.label("user_id"),
                users.c.email.label("user_email"),
                func.coalesce(lead_counts.c.lead_count, 0).label("lead_count"),
            )
            .select_from(
                search_runs.outerjoin(users, users.c.id == search_runs.c.user_id).outerjoin(
                    lead_counts, lead_counts.c.run_id == search_runs.c.id
                )
            )
            .order_by(search_runs.c.created_at.desc())
            .limit(max(1, min(limit, 500)))
        )
        if status:
            stmt = stmt.where(search_runs.c.status == status)
        if user_id:
            stmt = stmt.where(users.c.public_id == user_id)
        with engine.connect() as conn:
            rows = [dict(r) for r in conn.execute(stmt).mappings().all()]
        for r in rows:
            for k in ("created_at", "started_at", "completed_at"):
                r[k] = _iso(r.get(k))
        return rows

    def admin_list_payments(limit: int = 100, user_id: str = "") -> list[dict[str, Any]]:
        stmt = (
            select(
                payment_orders.c.public_id.label("id"),
                payment_orders.c.pack_id,
                payment_orders.c.credits,
                payment_orders.c.amount,
                payment_orders.c.currency,
                payment_orders.c.status,
                payment_orders.c.is_test,
                payment_orders.c.razorpay_order_id,
                payment_orders.c.razorpay_payment_id,
                payment_orders.c.created_at,
                payment_orders.c.paid_at,
                users.c.public_id.label("user_id"),
                users.c.email.label("user_email"),
            )
            .select_from(payment_orders.join(users, users.c.id == payment_orders.c.user_id))
            .order_by(payment_orders.c.created_at.desc())
            .limit(max(1, min(limit, 500)))
        )
        if user_id:
            stmt = stmt.where(users.c.public_id == user_id)
        with engine.connect() as conn:
            rows = [dict(r) for r in conn.execute(stmt).mappings().all()]
        for r in rows:
            r["amount"] = round(int(r["amount"]) / 100, 2)
            r["is_test"] = bool(r["is_test"])
            for k in ("created_at", "paid_at"):
                r[k] = _iso(r.get(k))
        return rows

    def health_snapshot() -> dict[str, Any]:
        now = _now()
        with engine.connect() as conn:
            conn.execute(select(1))
            queued = int(
                conn.execute(select(func.count()).select_from(search_runs).where(search_runs.c.status == "queued")).scalar() or 0
            )
            oldest = conn.execute(
                select(func.min(search_runs.c.created_at)).where(search_runs.c.status == "queued")
            ).scalar()
        return {"queued": queued, "oldest_queued_seconds": int((now - oldest).total_seconds()) if oldest else 0}

    def requeue_run(run_id: str) -> None:
        """Admin retry of a failed search (credits are only charged on success)."""
        now = _now()
        with engine.begin() as conn:
            conn.execute(
                update(search_runs)
                .where(and_(search_runs.c.public_id == run_id, search_runs.c.status == "failed"))
                .values(
                    status="queued",
                    progress_pct=0,
                    current_stage="Queued again by support",
                    error_message="",
                    attempts=0,
                    run_after=now,
                    locked_by=None,
                    locked_until=None,
                    completed_at=None,
                    updated_at=now,
                )
            )

    # ------------------------------------------------------------------ email codes

    CODE_TTL_SECONDS = 600
    MAX_CODE_ATTEMPTS = 5

    def _code_key() -> bytes:
        secret = os.getenv("AUTH_SECRET") or "local-dev-only"
        return hmac.new(secret.encode(), b"email-code-v1", hashlib.sha256).digest()

    def _code_hash(email: str, purpose: str, code: str) -> str:
        return hmac.new(_code_key(), f"{purpose}|{email}|{code}".encode(), hashlib.sha256).hexdigest()

    def store_email_code(email: str, purpose: str, code: str, ttl_seconds: int = 0) -> int:
        """Saves a new code; older codes for the same email+purpose stop working."""
        now = _now()
        with engine.begin() as conn:
            conn.execute(delete(email_codes).where(and_(email_codes.c.email == email, email_codes.c.purpose == purpose)))
            res = conn.execute(
                insert(email_codes).values(
                    email=email,
                    purpose=purpose,
                    code_hash=_code_hash(email, purpose, code),
                    attempts=0,
                    expires_at=now + timedelta(seconds=ttl_seconds or CODE_TTL_SECONDS),
                    created_at=now,
                )
            )
            return int(res.inserted_primary_key[0])

    def delete_email_code(code_id: int) -> None:
        with engine.begin() as conn:
            conn.execute(delete(email_codes).where(email_codes.c.id == code_id))

    def consume_email_code(email: str, purpose: str, code: str) -> bool:
        """True once for the right, unexpired code. Attempts are counted before
        comparing (atomically), so parallel guesses cannot pass the limit."""
        now = _now()
        with engine.begin() as conn:
            row = conn.execute(
                select(email_codes.c.id, email_codes.c.code_hash)
                .where(and_(email_codes.c.email == email, email_codes.c.purpose == purpose, email_codes.c.expires_at > now))
                .order_by(email_codes.c.id.desc())
                .limit(1)
            ).first()
            if not row:
                return False
            counted = conn.execute(
                update(email_codes)
                .where(and_(email_codes.c.id == row.id, email_codes.c.attempts < MAX_CODE_ATTEMPTS))
                .values(attempts=email_codes.c.attempts + 1)
            )
        if not counted.rowcount or not hmac.compare_digest(row.code_hash, _code_hash(email, purpose, code)):
            return False
        with engine.begin() as conn:
            # Single use: whoever deletes it first wins.
            return bool(conn.execute(delete(email_codes).where(email_codes.c.id == row.id)).rowcount)

    def mail_sent_today() -> int:
        start = _now().replace(hour=0, minute=0, second=0, microsecond=0)
        with engine.connect() as conn:
            return int(conn.execute(select(func.count()).select_from(mail_log).where(mail_log.c.created_at >= start)).scalar() or 0)

    def record_mail_sent(kind: str) -> None:
        with engine.begin() as conn:
            conn.execute(insert(mail_log).values(kind=kind, created_at=_now()))

    def purge_expired_codes() -> None:
        with engine.begin() as conn:
            conn.execute(delete(email_codes).where(email_codes.c.expires_at <= _now()))
            conn.execute(delete(mail_log).where(mail_log.c.created_at <= _now() - timedelta(days=60)))

    def mark_email_verified(user_id: str) -> None:
        with engine.begin() as conn:
            conn.execute(
                update(users)
                .where(and_(users.c.public_id == user_id, users.c.email_verified_at.is_(None)))
                .values(email_verified_at=_now())
            )

    def upgrade_password_hash(user_id: str, password_hash: str) -> None:
        """Same password, stored with a stronger hash. Keeps every device signed in."""
        with engine.begin() as conn:
            conn.execute(update(users).where(users.c.public_id == user_id).values(password_hash=password_hash))

    def set_user_password(user_id: str, password_hash: str) -> None:
        """New password; bumping auth_version signs out every other device."""
        with engine.begin() as conn:
            conn.execute(
                update(users)
                .where(users.c.public_id == user_id)
                .values(
                    password_hash=password_hash,
                    auth_version=users.c.auth_version + 1,
                    updated_at=_now(),
                )
            )

    # ------------------------------------------------------------------ recovery keys

    _KEY_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # 32 symbols, no 0/O or 1/I

    def _normalize_key(raw: str) -> str:
        return "".join(ch for ch in (raw or "").upper() if ch.isalnum())

    def _recovery_hash(email: str, key: str) -> str:
        secret = os.getenv("AUTH_SECRET") or "local-dev-only"
        k = hmac.new(secret.encode(), b"recovery-key-v1", hashlib.sha256).digest()
        return hmac.new(k, f"{email}|{_normalize_key(key)}".encode(), hashlib.sha256).hexdigest()

    def new_recovery_key(user_id: str) -> str:
        """Creates (or replaces) the account's recovery key. 100 random bits.
        Returned once for the user to save; only a keyed hash is stored."""
        import secrets as _secrets

        raw = "".join(_secrets.choice(_KEY_ALPHABET) for _ in range(20))
        key = "-".join(raw[i : i + 5] for i in range(0, 20, 5))
        user = get_user_by_id(user_id)
        if not user:
            raise ValueError("unknown user")
        with engine.begin() as conn:
            conn.execute(
                update(users)
                .where(users.c.public_id == user_id)
                .values(recovery_key_hash=_recovery_hash(user["email"], key), recovery_key_created_at=_now(), updated_at=_now())
            )
        return key

    def recovery_key_matches(email: str, key: str) -> Optional[dict[str, Any]]:
        user = get_user_by_email(email)
        expected = (user or {}).get("recovery_key_hash") or ""
        given = _recovery_hash(email, key)
        # Compare even when there is no user, so timing does not reveal accounts.
        if hmac.compare_digest(expected or "0" * 64, given) and user and expected:
            return user
        return None

    # ------------------------------------------------------------------ Lead Watch

    WATCH_INTERVALS = {"daily": 1, "every_3_days": 3, "weekly": 7}  # days
    WATCH_LIMITS = {"free_trial": 1}  # active watches per plan; anything else gets the default
    WATCH_LIMIT_DEFAULT = 20
    # Map listings are cached for 6 hours (map_services), so an earlier re-check
    # would only see the same businesses.
    WATCH_RUN_NOW_COOLDOWN = int(os.getenv("WATCH_RUN_NOW_COOLDOWN", "21600"))
    FREE_TRIAL_MAX_LEADS = 20

    def watch_limit(plan: str) -> int:
        return WATCH_LIMITS.get(plan, WATCH_LIMIT_DEFAULT)

    def _watch_select():  # type: ignore[no-untyped-def]
        cols = [c for c in lead_watches.c if c.name not in ("id", "user_id", "public_id")]
        return select(
            lead_watches.c.id.label("_pk"),
            lead_watches.c.public_id.label("id"),
            users.c.public_id.label("user_id"),
            *cols,
        ).select_from(lead_watches.join(users, users.c.id == lead_watches.c.user_id))

    def _hydrate_watch(row: RowMapping) -> dict[str, Any]:
        d = dict(row)
        d.pop("_pk", None)
        for key in ("next_run_at", "last_run_at", "created_at", "updated_at"):
            d[key] = _iso(d.get(key))
        p = d.get("request_payload") or {}
        d["summary"] = {
            "keyword": p.get("custom_keyword") or p.get("category", ""),
            "category": p.get("category", ""),
            "city": p.get("city", ""),
            "area": p.get("area", ""),
            "country": p.get("country", ""),
            "radius_km": p.get("radius_km", 0),
        }
        return d

    def credits_on_hold(user_id: str) -> int:
        """Credits that searches still waiting or running may use. Old stuck runs do not count."""
        from auth import PLAN_CONFIGS

        with engine.connect() as conn:
            rows = conn.execute(
                select(search_runs.c.target_count, users.c.plan)
                .select_from(search_runs.join(users, users.c.id == search_runs.c.user_id))
                .where(
                    and_(
                        users.c.public_id == user_id,
                        search_runs.c.status.in_(("queued", "running")),
                        search_runs.c.created_at > _now() - timedelta(hours=1),
                    )
                )
            ).all()
        return sum(
            min(int(r.target_count), int(PLAN_CONFIGS.get(r.plan, PLAN_CONFIGS["free_trial"])["unlocked_per_run"]))
            for r in rows
        )

    def count_active_watches(user_id: str) -> int:
        with engine.connect() as conn:
            return int(
                conn.execute(
                    select(func.count())
                    .select_from(lead_watches.join(users, users.c.id == lead_watches.c.user_id))
                    .where(and_(users.c.public_id == user_id, lead_watches.c.status == "active"))
                ).scalar()
                or 0
            )

    def create_watch(
        user_id: str,
        *,
        name: str,
        request_payload: dict[str, Any],
        frequency: str,
        max_new_per_run: int,
        source_run_id: str = "",
    ) -> dict[str, Any]:
        now = _now()
        public_id = _new_public_id()
        with engine.begin() as conn:
            conn.execute(
                insert(lead_watches).values(
                    public_id=public_id,
                    user_id=_user_pk(conn, user_id),
                    name=name[:160],
                    request_payload=request_payload,
                    frequency=frequency,
                    max_new_per_run=max_new_per_run,
                    status="active",
                    paused_reason="",
                    # The search it was made from counts as the first check.
                    next_run_at=now + timedelta(days=WATCH_INTERVALS[frequency]),
                    last_run_at=now if source_run_id else None,
                    last_run_id=source_run_id or None,
                    created_at=now,
                    updated_at=now,
                )
            )
        return get_watch(public_id)  # type: ignore[return-value]

    def get_watch(watch_id: str) -> Optional[dict[str, Any]]:
        with engine.connect() as conn:
            row = conn.execute(_watch_select().where(lead_watches.c.public_id == watch_id)).mappings().first()
        return _hydrate_watch(row) if row else None

    def list_watches(user_id: str) -> list[dict[str, Any]]:
        with engine.connect() as conn:
            rows = conn.execute(
                _watch_select().where(users.c.public_id == user_id).order_by(lead_watches.c.created_at.desc())
            ).mappings().all()
        return [_hydrate_watch(r) for r in rows]

    def list_watch_runs(watch_id: str, limit: int = 20) -> list[dict[str, Any]]:
        lead_count = select(func.count(leads.c.id)).where(leads.c.run_id == search_runs.c.id).scalar_subquery()
        stmt = (
            _run_select()
            .add_columns(lead_count.label("lead_count"))
            .where(lead_watches.c.public_id == watch_id)
            .order_by(search_runs.c.created_at.desc())
            .limit(limit)
        )
        with engine.connect() as conn:
            rows = conn.execute(stmt).mappings().all()
        out = []
        for r in rows:
            d = dict(r)
            count = d.pop("lead_count", 0)
            out.append(_hydrate_run(d, lead_count=count))
        return out

    def update_watch(watch_id: str, updates: dict[str, Any]) -> Optional[dict[str, Any]]:
        allowed = {k: v for k, v in updates.items() if k in ("name", "frequency", "max_new_per_run", "status")}
        if not allowed:
            return get_watch(watch_id)
        now = _now()
        with engine.begin() as conn:
            row = conn.execute(
                select(lead_watches.c.id, lead_watches.c.status, lead_watches.c.frequency, lead_watches.c.last_run_at)
                .where(lead_watches.c.public_id == watch_id)
                .with_for_update()
            ).first()
            if not row:
                return None
            values: dict[str, Any] = dict(allowed, updated_at=now)
            freq = allowed.get("frequency", row.frequency)
            resuming = allowed.get("status") == "active" and row.status != "active"
            if resuming:
                values["paused_reason"] = ""
            if resuming or "frequency" in allowed:
                base = row.last_run_at or now
                nxt = base + timedelta(days=WATCH_INTERVALS[freq])
                # A watch resumed after a long pause checks again soon, not in the past.
                values["next_run_at"] = max(nxt, now + timedelta(minutes=1))
            conn.execute(update(lead_watches).where(lead_watches.c.id == row.id).values(**values))
        return get_watch(watch_id)

    def delete_watch(watch_id: str) -> None:
        with engine.begin() as conn:
            conn.execute(delete(lead_watches).where(lead_watches.c.public_id == watch_id))

    def mark_watch_seen(watch_id: str) -> None:
        with engine.begin() as conn:
            conn.execute(update(lead_watches).where(lead_watches.c.public_id == watch_id).values(unseen_new=0))

    def unseen_watch_leads(user_id: str) -> int:
        with engine.connect() as conn:
            return int(
                conn.execute(
                    select(func.coalesce(func.sum(lead_watches.c.unseen_new), 0))
                    .select_from(lead_watches.join(users, users.c.id == lead_watches.c.user_id))
                    .where(users.c.public_id == user_id)
                ).scalar()
                or 0
            )

    def _pause_watch(conn, watch_pk: int, reason: str) -> None:  # type: ignore[no-untyped-def]
        conn.execute(
            update(lead_watches)
            .where(lead_watches.c.id == watch_pk)
            .values(status="paused", paused_reason=reason[:255], next_run_at=None, updated_at=_now())
        )

    OUT_OF_CREDITS = "Paused: your credits ran out. Buy a credit pack, then resume this watch."

    def start_watch_run(watch_id: str, *, manual: bool = False) -> tuple[Optional[str], str]:
        """Queue one check for a watch. Returns (run_id, "") or (None, reason).

        Used by the worker's scheduler (due watches) and by "Check now".
        Everything happens in one transaction holding the watch row, so two
        workers can never start the same check twice.
        """
        now = _now()
        with engine.begin() as conn:
            stmt = select(lead_watches).where(lead_watches.c.public_id == watch_id)
            stmt = stmt.with_for_update(skip_locked=True) if (IS_MYSQL and not manual) else stmt.with_for_update()
            w = conn.execute(stmt).mappings().first()
            if not w:
                return None, "This watch no longer exists."
            if w["status"] != "active":
                return None, "This watch is paused. Resume it first."
            interval = timedelta(days=WATCH_INTERVALS.get(w["frequency"], 7))

            busy = conn.execute(
                select(func.count())
                .select_from(search_runs)
                .where(and_(search_runs.c.watch_id == w["id"], search_runs.c.status.in_(("queued", "running"))))
            ).scalar()
            if busy:
                if not manual:  # try again in an hour
                    conn.execute(
                        update(lead_watches)
                        .where(lead_watches.c.id == w["id"])
                        .values(next_run_at=now + timedelta(hours=1))
                    )
                return None, "A check for this watch is already running."
            if manual and w["last_run_at"] and (now - w["last_run_at"]).total_seconds() < WATCH_RUN_NOW_COOLDOWN:
                wait_min = int((WATCH_RUN_NOW_COOLDOWN - (now - w["last_run_at"]).total_seconds()) // 60) + 1
                return None, (
                    "This watch was checked recently. Map listings refresh every few hours, so check again in "
                    f"{wait_min // 60}h {wait_min % 60}m."
                )

            user = conn.execute(select(users).where(users.c.id == w["user_id"])).mappings().first()
            if not user or user["status"] != "active":
                _pause_watch(conn, w["id"], "Paused: the account is not active.")
                return None, "The account is not active."
            remaining = int(user["credits_total"]) - int(user["credits_used"])
            if remaining <= 0:
                _pause_watch(conn, w["id"], OUT_OF_CREDITS)
                return None, OUT_OF_CREDITS

            target = min(int(w["max_new_per_run"]), remaining)
            if user["plan"] == "free_trial":
                target = min(target, FREE_TRIAL_MAX_LEADS)
            payload = dict(w["request_payload"] or {})
            payload["target_count"] = max(1, target)
            payload["deduplicate_across_runs"] = True  # the whole point: only businesses they don't have

            run_id = _new_public_id()
            note = "Checked now by you." if manual else "Scheduled Lead Watch check."
            conn.execute(
                insert(search_runs).values(
                    **_clip(
                        search_runs,
                        {
                            "public_id": run_id,
                            "user_id": user["id"],
                            "watch_id": w["id"],
                            "category": payload.get("category", "custom"),
                            "custom_keyword": payload.get("custom_keyword") or "",
                            "country": payload.get("country", ""),
                            "city": payload.get("city", ""),
                            "area": payload.get("area") or "",
                            "radius_km": payload.get("radius_km", 6),
                            "target_count": payload["target_count"],
                            "freshness_mode": payload.get("freshness_mode", "balanced_crawl"),
                            "require_phone_or_email": bool(payload.get("require_phone_or_email")),
                            "only_missing_website": bool(payload.get("only_missing_website")),
                            "pitch_goal": payload.get("pitch_goal", ""),
                            "sender_name": payload.get("sender_name") or "",
                            "sender_company": payload.get("sender_company") or "",
                            "status": "queued",
                            "progress_pct": 2,
                            "current_stage": "Lead Watch: looking for new businesses",
                            "logs": [{"ts": utc_now(), "message": f"{note} Only businesses you don't have yet are kept."}],
                            "request_payload": payload,
                            "credits_charged": 0,
                            "created_at": now,
                            "updated_at": now,
                        },
                    )
                )
            )
            conn.execute(
                update(lead_watches)
                .where(lead_watches.c.id == w["id"])
                .values(
                    last_run_at=now,
                    last_run_id=run_id,
                    runs_count=lead_watches.c.runs_count + 1,
                    next_run_at=now + interval,
                    updated_at=now,
                )
            )
        return run_id, ""

    def due_watch_ids(limit: int = 20) -> list[str]:
        with engine.connect() as conn:
            return [
                r[0]
                for r in conn.execute(
                    select(lead_watches.c.public_id)
                    .where(and_(lead_watches.c.status == "active", lead_watches.c.next_run_at <= _now()))
                    .order_by(lead_watches.c.next_run_at)
                    .limit(limit)
                )
            ]

    def finish_watch_run(run_id: str) -> Optional[dict[str, Any]]:
        """After a watch's search ends: record how many new businesses it found."""
        with engine.begin() as conn:
            run = conn.execute(
                select(search_runs.c.id, search_runs.c.watch_id, search_runs.c.status, search_runs.c.user_id).where(
                    search_runs.c.public_id == run_id
                )
            ).first()
            if not run or not run.watch_id or run.status not in ("completed", "failed"):
                return None
            found = 0
            if run.status == "completed":
                found = int(
                    conn.execute(select(func.count()).select_from(leads).where(leads.c.run_id == run.id)).scalar() or 0
                )
            values: dict[str, Any] = {"last_new_count": found, "updated_at": _now()}
            if run.status == "completed":
                values.update(
                    total_new=lead_watches.c.total_new + found,
                    unseen_new=lead_watches.c.unseen_new + found,
                    empty_streak=0 if found else lead_watches.c.empty_streak + 1,
                )
            conn.execute(update(lead_watches).where(lead_watches.c.id == run.watch_id).values(**values))
            user = conn.execute(
                select(users.c.credits_total, users.c.credits_used).where(users.c.id == run.user_id)
            ).first()
            if user and int(user.credits_total) - int(user.credits_used) <= 0:
                _pause_watch(conn, run.watch_id, OUT_OF_CREDITS)
        return {"run_id": run_id, "found": found}

    def watch_stats() -> dict[str, int]:
        with engine.connect() as conn:
            active = conn.execute(
                select(func.count()).select_from(lead_watches).where(lead_watches.c.status == "active")
            ).scalar()
            total = conn.execute(select(func.count()).select_from(lead_watches)).scalar()
            new = conn.execute(select(func.coalesce(func.sum(lead_watches.c.total_new), 0))).scalar()
        return {"active": int(active or 0), "total": int(total or 0), "new_leads": int(new or 0)}

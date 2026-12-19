"""Toolyconvert Leads database schema (MySQL 8.4), same conventions as Studio.

Conventions:
- Tables and columns are snake_case.
- Internal numeric ids (BIGINT) are never exposed by the API; ``public_id``
  (a UUID string) is. Foreign keys use the internal ids.
- All DATETIME columns hold UTC with millisecond precision. The MySQL server
  runs with default-time-zone=+00:00.
- Index, unique and foreign-key names are explicit: ix_*, uq_*, fk_*.
- Schema changes go through Alembic migrations (backend/migrations), run by the
  migration user. The runtime user can only read and write data.

The same tables also work on SQLite, which is kept only as a no-setup fallback
when DATABASE_URL is not set (created with metadata.create_all, no migrations).
"""

from __future__ import annotations

from sqlalchemy import (
    JSON,
    BigInteger,
    Boolean,
    Column,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    MetaData,
    SmallInteger,
    String,
    Table,
    Text,
)
from sqlalchemy.dialects import mysql

metadata = MetaData()

# BIGINT UNSIGNED AUTO_INCREMENT on MySQL; INTEGER PRIMARY KEY on SQLite (which
# is what SQLite needs for auto-increment ids).
PK = BigInteger().with_variant(mysql.BIGINT(unsigned=True), "mysql", "mariadb").with_variant(
    Integer(), "sqlite"
)
FK = BigInteger().with_variant(mysql.BIGINT(unsigned=True), "mysql", "mariadb")
TS = DateTime().with_variant(mysql.DATETIME(fsp=3), "mysql", "mariadb")
LONG_TEXT = Text().with_variant(mysql.MEDIUMTEXT(), "mysql", "mariadb")

users = Table(
    "users",
    metadata,
    Column("id", PK, primary_key=True, autoincrement=True),
    Column("public_id", String(36), nullable=False),
    Column("name", String(120), nullable=False),
    Column("company", String(160), nullable=False, server_default=""),
    Column("email", String(191), nullable=False),
    Column("password_hash", String(255), nullable=False),
    Column("plan", String(32), nullable=False, server_default="free_trial"),
    Column("credits_total", Integer, nullable=False, server_default="25"),
    Column("credits_used", Integer, nullable=False, server_default="0"),
    Column("billing_status", String(32), nullable=False, server_default="trial"),
    # user | admin. Admins are also listed in ADMIN_EMAILS; both must agree.
    Column("role", String(16), nullable=False, server_default="user"),
    # active | suspended (suspended accounts cannot sign in or search).
    Column("status", String(16), nullable=False, server_default="active"),
    Column("suspended_reason", String(255), nullable=True),
    Column("last_login_at", TS, nullable=True),
    Column("last_seen_at", TS, nullable=True),
    # Set when the owner proves the address with an emailed code.
    Column("email_verified_at", TS, nullable=True),
    # Bumped on password reset: every older sign-in token stops working.
    Column("auth_version", Integer, nullable=False, server_default="0"),
    # Keyed hash of the account's recovery key (shown once at sign-up). Resets
    # the password without email; a new key replaces the old one.
    Column("recovery_key_hash", String(64), nullable=True),
    Column("recovery_key_created_at", TS, nullable=True),
    # Google's permanent id for the person; their email address can change.
    Column("google_sub", String(64), nullable=True),
    Column("created_at", TS, nullable=False),
    Column("updated_at", TS, nullable=False),
    Index("uq_users_public_id", "public_id", unique=True),
    Index("uq_users_email", "email", unique=True),
    Index("uq_users_google_sub", "google_sub", unique=True),
    Index("ix_users_created", "created_at"),
)

search_runs = Table(
    "search_runs",
    metadata,
    Column("id", PK, primary_key=True, autoincrement=True),
    Column("public_id", String(36), nullable=False),
    Column(
        "user_id",
        FK,
        ForeignKey("users.id", ondelete="CASCADE", name="fk_search_runs_user"),
        nullable=True,
    ),
    Column("category", String(80), nullable=False),
    Column("custom_keyword", String(160), nullable=False, server_default=""),
    Column("country", String(80), nullable=False),
    Column("city", String(120), nullable=False),
    Column("area", String(160), nullable=False, server_default=""),
    Column("radius_km", SmallInteger, nullable=False, server_default="6"),
    Column("target_count", SmallInteger, nullable=False, server_default="25"),
    Column("freshness_mode", String(32), nullable=False, server_default="balanced_crawl"),
    Column("require_phone_or_email", Boolean, nullable=False, server_default="0"),
    Column("only_missing_website", Boolean, nullable=False, server_default="0"),
    Column("pitch_goal", String(500), nullable=False),
    Column("sender_name", String(120), nullable=False, server_default=""),
    Column("sender_company", String(160), nullable=False, server_default=""),
    Column("resolved_location", String(500), nullable=False, server_default=""),
    Column("status", String(16), nullable=False, server_default="queued"),
    Column("progress_pct", SmallInteger, nullable=False, server_default="0"),
    Column("current_stage", String(255), nullable=False, server_default="Initializing"),
    # Last 80 progress lines: [{"ts": iso, "message": str}].
    Column("logs", JSON, nullable=False),
    Column("error_message", String(1000), nullable=False, server_default=""),
    # The validated request, so a run can be (re)started from the stream endpoint.
    Column("request_payload", JSON, nullable=True),
    Column("credits_charged", Integer, nullable=False, server_default="0"),
    # Job queue (searches run in the worker process, like Studio's scan_jobs).
    Column("attempts", SmallInteger, nullable=False, server_default="0"),
    Column("run_after", TS, nullable=True),
    Column("locked_by", String(128), nullable=True),
    Column("locked_until", TS, nullable=True),
    Column("started_at", TS, nullable=True),
    # Set when Lead Watch started this search (see lead_watches).
    Column(
        "watch_id",
        FK,
        ForeignKey("lead_watches.id", ondelete="SET NULL", name="fk_search_runs_watch"),
        nullable=True,
    ),
    Column("created_at", TS, nullable=False),
    Column("completed_at", TS, nullable=True),
    Column("updated_at", TS, nullable=False),
    Index("uq_search_runs_public_id", "public_id", unique=True),
    Index("ix_search_runs_claim", "status", "run_after", "created_at"),
    Index("ix_search_runs_stale", "status", "locked_until"),
    Index("ix_search_runs_user_created", "user_id", "created_at"),
    Index("ix_search_runs_created", "created_at"),
    Index("ix_search_runs_watch_created", "watch_id", "created_at"),
)

leads = Table(
    "leads",
    metadata,
    Column("id", PK, primary_key=True, autoincrement=True),
    Column("public_id", String(36), nullable=False),
    Column(
        "run_id",
        FK,
        ForeignKey("search_runs.id", ondelete="CASCADE", name="fk_leads_run"),
        nullable=False,
    ),
    Column("business_name", String(255), nullable=False),
    Column("category", String(80), nullable=False),
    Column("sub_category", String(120), nullable=False, server_default=""),
    Column("contact_name", String(160), nullable=False, server_default=""),
    Column("phone", String(64), nullable=False, server_default=""),
    Column("whatsapp_number", String(32), nullable=False, server_default=""),
    Column("email", String(255), nullable=False, server_default=""),
    Column("website", String(500), nullable=False, server_default=""),
    Column("address", String(500), nullable=False, server_default=""),
    Column("area", String(160), nullable=False, server_default=""),
    Column("city", String(120), nullable=False, server_default=""),
    Column("country", String(80), nullable=False, server_default=""),
    Column("lat", Float(precision=53).with_variant(mysql.DOUBLE(asdecimal=False), "mysql", "mariadb"), nullable=True),
    Column("lon", Float(precision=53).with_variant(mysql.DOUBLE(asdecimal=False), "mysql", "mariadb"), nullable=True),
    Column("opening_hours", String(500), nullable=False, server_default=""),
    Column("instagram", String(500), nullable=False, server_default=""),
    Column("linkedin", String(500), nullable=False, server_default=""),
    Column("facebook", String(500), nullable=False, server_default=""),
    Column("lead_score", SmallInteger, nullable=False, server_default="50"),
    Column("signals", JSON, nullable=False),
    Column("approach_strategy", Text, nullable=True),
    Column("recommended_channel", String(16), nullable=False, server_default="email"),
    Column("personalized_email_subject", String(255), nullable=False, server_default=""),
    Column("personalized_email_body", LONG_TEXT, nullable=True),
    Column("personalized_whatsapp", Text, nullable=True),
    Column("status", String(16), nullable=False, server_default="new"),
    Column("notes", Text, nullable=True),
    Column("source", String(120), nullable=False, server_default="Public Business Directory"),
    Column("crawled_at", TS, nullable=False),
    Column("last_contacted_at", TS, nullable=True),
    # What one look at the website found (see analysis.py), and the date to follow up.
    Column("site_audit", JSON, nullable=True),
    Column("follow_up_on", Date, nullable=True),
    Column("created_at", TS, nullable=False),
    Column("updated_at", TS, nullable=False),
    Index("uq_leads_public_id", "public_id", unique=True),
    Index("ix_leads_run_score", "run_id", "lead_score"),
    Index("ix_leads_business_name", "business_name"),
    Index("ix_leads_follow_up", "follow_up_on"),
)

outreach_events = Table(
    "outreach_events",
    metadata,
    Column("id", PK, primary_key=True, autoincrement=True),
    Column(
        "lead_id",
        FK,
        ForeignKey("leads.id", ondelete="CASCADE", name="fk_outreach_events_lead"),
        nullable=False,
    ),
    Column("channel", String(16), nullable=False),
    Column("recipient", String(255), nullable=False),
    Column("subject", String(255), nullable=False, server_default=""),
    Column("message", Text, nullable=False),
    Column("created_at", TS, nullable=False),
    Index("ix_outreach_events_lead_created", "lead_id", "created_at"),
)

# One free search per visitor without an account. The IP is stored only as an
# HMAC (never the raw address), the same way Studio counts anonymous use.
guest_trials = Table(
    "guest_trials",
    metadata,
    Column("id", PK, primary_key=True, autoincrement=True),
    Column("ip_hash", String(64), nullable=False),
    Column(
        "run_id",
        FK,
        ForeignKey("search_runs.id", ondelete="SET NULL", name="fk_guest_trials_run"),
        nullable=True,
    ),
    Column("created_at", TS, nullable=False),
    Index("uq_guest_trials_ip_hash", "ip_hash", unique=True),
)

# Razorpay one-time credit-pack purchases. Amounts are in paise (or cents).
payment_orders = Table(
    "payment_orders",
    metadata,
    Column("id", PK, primary_key=True, autoincrement=True),
    Column("public_id", String(36), nullable=False),
    Column(
        "user_id",
        FK,
        ForeignKey("users.id", ondelete="CASCADE", name="fk_payment_orders_user"),
        nullable=False,
    ),
    Column("pack_id", String(32), nullable=False),
    Column("credits", Integer, nullable=False),
    Column("amount", Integer, nullable=False),
    Column("currency", String(3), nullable=False, server_default="INR"),
    Column("razorpay_order_id", String(64), nullable=False),
    Column("razorpay_payment_id", String(64), nullable=True),
    # created -> paid (credits added exactly once) | failed
    Column("status", String(16), nullable=False, server_default="created"),
    Column("is_test", Boolean, nullable=False, server_default="0"),
    Column("created_at", TS, nullable=False),
    Column("paid_at", TS, nullable=True),
    Column("updated_at", TS, nullable=False),
    Index("uq_payment_orders_public_id", "public_id", unique=True),
    Index("uq_payment_orders_rzp_order", "razorpay_order_id", unique=True),
    Index("uq_payment_orders_rzp_payment", "razorpay_payment_id", unique=True),
    Index("ix_payment_orders_user_created", "user_id", "created_at"),
)

# Every Razorpay webhook we accepted, so a repeated delivery is processed once.
billing_events = Table(
    "billing_events",
    metadata,
    Column("id", PK, primary_key=True, autoincrement=True),
    Column("event_id", String(64), nullable=False),
    Column("event_type", String(64), nullable=False),
    Column("payload", JSON, nullable=False),
    Column("created_at", TS, nullable=False),
    Index("uq_billing_events_event_id", "event_id", unique=True),
)


# Cached answers from the public map services (geocoding 30 days, listings 6 hours).
http_cache = Table(
    "http_cache",
    metadata,
    Column("cache_key", String(64), primary_key=True),
    Column("service", String(32), nullable=False),
    Column("payload", JSON, nullable=False),
    Column("expires_at", TS, nullable=False),
    Column("created_at", TS, nullable=False),
    Index("ix_http_cache_expires", "expires_at"),
)

# One row per rate-limited service; every process books its next request slot
# here under a row lock, so API + worker together respect e.g. Nominatim's
# 1 request per second.
rate_slots = Table(
    "rate_slots",
    metadata,
    Column("service", String(32), primary_key=True),
    Column("next_at", TS, nullable=False),
)


# What happened, for the account's own history and the admin console:
# sign-ups, sign-ins, searches, exports, payments, and every admin action
# (actor_user_id set). Details hold counts and ids, never passwords or tokens.
activity_events = Table(
    "activity_events",
    metadata,
    Column("id", PK, primary_key=True, autoincrement=True),
    Column("user_id", PK, ForeignKey("users.id", name="fk_activity_events_user", ondelete="CASCADE"), nullable=True),
    Column(
        "actor_user_id",
        PK,
        ForeignKey("users.id", name="fk_activity_events_actor", ondelete="SET NULL"),
        nullable=True,
    ),
    Column("event_type", String(48), nullable=False),
    Column("detail", JSON, nullable=True),
    Column("ip_hash", String(64), nullable=True),
    Column("created_at", TS, nullable=False),
    Index("ix_activity_events_user_created", "user_id", "created_at"),
    Index("ix_activity_events_type_created", "event_type", "created_at"),
    Index("ix_activity_events_created", "created_at"),
)


# One-time 6-digit codes sent by email (sign-in, password reset, verification).
# Only a keyed hash is stored; only the newest code per email+purpose works.
email_codes = Table(
    "email_codes",
    metadata,
    Column("id", PK, primary_key=True, autoincrement=True),
    Column("email", String(191), nullable=False),
    Column("purpose", String(16), nullable=False),
    Column("code_hash", String(64), nullable=False),
    Column("attempts", SmallInteger, nullable=False, server_default="0"),
    Column("expires_at", TS, nullable=False),
    Column("created_at", TS, nullable=False),
    Index("ix_email_codes_email_purpose", "email", "purpose"),
    Index("ix_email_codes_expires", "expires_at"),
)

# Every email we send (no addresses), to stay inside the provider's daily limit.
mail_log = Table(
    "mail_log",
    metadata,
    Column("id", PK, primary_key=True, autoincrement=True),
    Column("kind", String(24), nullable=False),
    Column("created_at", TS, nullable=False),
    Index("ix_mail_log_created", "created_at"),
)


# Lead Watch: a saved search that re-runs on a schedule and keeps only the
# businesses the account does not have yet. Credits are charged per new lead,
# never more than max_new_per_run in one check. When the account runs out of
# credits the watch pauses itself (paused_reason says why).
lead_watches = Table(
    "lead_watches",
    metadata,
    Column("id", PK, primary_key=True, autoincrement=True),
    Column("public_id", String(36), nullable=False),
    Column(
        "user_id",
        FK,
        ForeignKey("users.id", ondelete="CASCADE", name="fk_lead_watches_user"),
        nullable=False,
    ),
    Column("name", String(160), nullable=False),
    Column("request_payload", JSON, nullable=False),
    Column("frequency", String(16), nullable=False, server_default="weekly"),
    Column("max_new_per_run", SmallInteger, nullable=False, server_default="10"),
    Column("status", String(16), nullable=False, server_default="active"),
    Column("paused_reason", String(255), nullable=False, server_default=""),
    Column("next_run_at", TS, nullable=True),
    Column("last_run_at", TS, nullable=True),
    # public id of the newest search (no FK: search_runs already points here)
    Column("last_run_id", String(36), nullable=True),
    Column("last_new_count", Integer, nullable=False, server_default="0"),
    Column("total_new", Integer, nullable=False, server_default="0"),
    Column("unseen_new", Integer, nullable=False, server_default="0"),
    Column("runs_count", Integer, nullable=False, server_default="0"),
    Column("empty_streak", SmallInteger, nullable=False, server_default="0"),
    Column("created_at", TS, nullable=False),
    Column("updated_at", TS, nullable=False),
    Index("uq_lead_watches_public_id", "public_id", unique=True),
    Index("ix_lead_watches_due", "status", "next_run_at"),
    Index("ix_lead_watches_user", "user_id", "created_at"),
)

from __future__ import annotations

import asyncio
import json
import os
import re
import threading
import uuid
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response, StreamingResponse

from auth import (
    PLAN_CONFIGS,
    create_access_token,
    decode_access_token,
    get_unlocked_limit_for_viewer,
    hash_password,
    needs_rehash,
    is_lead_locked_in_run,
    public_user_dict,
    redact_run_for_viewer,
    verify_password,
)
from crawler import deep_enrich_single_lead, geocode_location, trade_names
from exporter import build_csv_bytes, build_xlsx_bytes
from sample_data import sample_run
from models import (
    NO_COMPANY,
    NO_NAME,
    BulkStatusRequest,
    CreateWatchRequest,
    UpdateWatchRequest,
    CodeLoginRequest,
    EmailCodeRequest,
    PasswordResetRequest,
    NewRecoveryKeyRequest,
    RecoveryResetRequest,
    VerifyEmailRequest,
    CreateOrderRequest,
    CreateRunRequest,
    FailedPaymentRequest,
    VerifyPaymentRequest,
    GeocodePreviewRequest,
    GoogleSignInRequest,
    GeocodePreviewResponse,
    NearbyCityRequest,
    PlaceSuggestRequest,
    GrantCreditsRequest,
    LeadUpdateRequest,
    LoginRequest,
    OutreachLogRequest,
    RegisterRequest,
    SelectPlanRequest,
)
from outreach import CATEGORY_CATALOG, generate_followup_sequence, regenerate_outreach_for_tone, write_messages
import billing
import google_auth
import mailer
import places
import ratelimit
import signup_guard
from analysis import analyse, peers, proposal
import secrets
from storage import (
    CODE_TTL_SECONDS,
    WATCH_INTERVALS,
    count_active_watches,
    credits_on_hold,
    has_same_inbox,
    link_google,
    signups_today,
    create_watch,
    follow_ups_due,
    get_pipeline,
    delete_watch,
    get_run_request_payload,
    get_watch,
    list_watch_runs,
    list_watches,
    mark_watch_seen,
    start_watch_run,
    unseen_watch_leads,
    update_watch,
    watch_limit,
    consume_email_code,
    delete_email_code,
    mail_sent_today,
    mark_email_verified,
    record_mail_sent,
    set_user_password,
    upgrade_password_hash,
    new_recovery_key,
    recovery_key_matches,
    store_email_code,
    health_snapshot,
    log_activity,
    record_login,
    touch_last_seen,
    bulk_update_lead_status,
    claim_guest_trial,
    create_payment_order,
    delete_run,
    get_payment_order,
    guest_run_id,
    guest_trial_used,
    hash_ip,
    list_payment_orders,
    mark_order_failed,
    mark_order_paid,
    record_billing_event,
    run_guest_ip_hash,
    create_run,
    create_user,
    get_lead,
    get_run,
    get_usage_stats,
    get_user_by_email,
    get_user_by_google,
    get_user_by_id,
    grant_user_credits,
    init_db,
    list_runs,
    log_outreach,
    queue_position,
    update_lead,
    update_user_plan_and_credits,
    utc_now,
)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    # Read the city list now, so the first visitor does not wait for it.
    threading.Thread(target=places.warm_up, daemon=True).start()
    yield


app = FastAPI(
    title="Toolyconvert Leads API",
    version="1.0.0",
    lifespan=lifespan,
)
init_db()

_raw_origins = os.getenv("ALLOWED_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000")
_origins = [o.strip() for o in _raw_origins.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_origins,
    allow_origin_regex=None if os.getenv("APP_ENV") == "production" else r"https://.*\.vercel\.app",
    allow_credentials="*" not in _origins,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def security_headers(request: Request, call_next):  # type: ignore[no-untyped-def]
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "no-referrer")
    if request.url.path.startswith(("/api/auth", "/api/admin", "/api/billing", "/api/runs", "/api/leads")):
        response.headers.setdefault("Cache-Control", "no-store")
    return response


@app.get("/api/health")
async def health() -> dict[str, object]:
    """For uptime checks: database reachable and the search queue moving."""
    try:
        snap = health_snapshot()
    except Exception:  # noqa: BLE001
        raise HTTPException(status_code=503, detail="database unavailable")
    status = "ok" if snap["oldest_queued_seconds"] < 300 else "degraded"
    return {"status": status, "service": "toolyconvert-leads", **snap}


def _extract_token(request: Request, token_query: str = "") -> str:
    auth_header = request.headers.get("authorization") or ""
    if auth_header.lower().startswith("bearer "):
        return auth_header[7:].strip()
    return (token_query or "").strip()


def _get_optional_user(request: Request, token_query: str = "") -> dict | None:
    tok = _extract_token(request, token_query)
    if not tok:
        return None
    payload = decode_access_token(tok)
    if not payload or not payload.get("sub"):
        return None
    user = get_user_by_id(str(payload["sub"]))
    if user and int(payload.get("v", 0)) != int(user.get("auth_version") or 0):
        return None  # signed out by a password reset
    if user and user.get("status") == "suspended":
        raise HTTPException(
            status_code=403,
            detail="This account is suspended. Contact support@toolyconvert.com if you think this is a mistake.",
        )
    if user:
        touch_last_seen(user["id"])
    return user


def _require_user(request: Request, token_query: str = "") -> dict:
    user = _get_optional_user(request, token_query)
    if not user:
        raise HTTPException(
            status_code=401,
            detail="Please sign in or create a free account to access your workspace and credits.",
        )
    return user


GUEST_MAX_LEADS = 10
GUEST_TRIAL_MESSAGE = (
    "You have used your free guest search. Create a free account to get "
    f"{PLAN_CONFIGS['free_trial']['credits']} free leads."
)


def _client_ip(request: Request) -> str:
    """Visitor IP. Behind nginx (TRUST_PROXY=1) the real IP is in X-Real-IP."""
    if os.getenv("TRUST_PROXY") == "1":
        real = request.headers.get("x-real-ip") or (request.headers.get("x-forwarded-for") or "").split(",")[0]
        if real.strip():
            return real.strip()
    return request.client.host if request.client else "unknown"


def _guest_hash(request: Request) -> str:
    return hash_ip(_client_ip(request))


def _can_access_run(run_id: str, owner_id: str, viewer: dict | None, request: Request) -> bool:
    """Owners see their runs; a guest sees only the one free search they ran."""
    if owner_id:
        return bool(viewer and viewer["id"] == owner_id)
    return run_guest_ip_hash(run_id) == _guest_hash(request)


def _assert_run_access(run: dict, viewer: dict | None, request: Request) -> None:
    if not _can_access_run(run["id"], run.get("user_id") or "", viewer, request):
        raise HTTPException(status_code=404, detail="Run not found")


def _dev_grants_enabled() -> bool:
    """Free plan switching / credit grants exist only for local testing."""
    return os.getenv("BILLING_DEV_GRANTS") == "1"


@app.post("/api/auth/register")
async def auth_register(payload: RegisterRequest, request: Request) -> dict[str, object]:
    ratelimit.check("register", _client_ip(request))
    if payload.website:  # a field people never see; only programs fill it in
        raise HTTPException(status_code=400, detail="We could not create the account. Please try again.")
    if get_user_by_email(payload.email) or has_same_inbox(payload.email):
        raise HTTPException(status_code=409, detail="An account with this email already exists. Please log in.")
    problem = await asyncio.to_thread(signup_guard.email_problem, payload.email)
    problem = problem or signup_guard.password_problem(payload.password, payload.email)
    if problem:
        raise HTTPException(status_code=422, detail=problem)
    if os.getenv("RATE_LIMITS", "1") != "0" and signups_today(_guest_hash(request)) >= signup_guard.SIGNUPS_PER_DAY:
        raise HTTPException(
            status_code=429,
            detail="Too many new accounts from this connection today. Log in to your account, or try again tomorrow.",
        )
    user_id = str(uuid.uuid4())
    user = create_user(
        {
            "id": user_id,
            "name": payload.name,
            "company": payload.company or "Independent",
            "email": payload.email,
            "password_hash": await asyncio.to_thread(hash_password, payload.password),
            "plan": "free_trial",
            "credits_total": PLAN_CONFIGS["free_trial"]["credits"],
            "credits_used": 0,
            "billing_status": "trial",
        }
    )
    record_login(user_id)
    log_activity("signup", user_id=user_id, ip_hash=_guest_hash(request))
    # Shown once: lets the owner reset the password without any email service.
    recovery_key = new_recovery_key(user_id)
    user = get_user_by_id(user_id) or user
    # Best effort, only when email sending is configured.
    if mailer.available():
        await _send_code(user["email"], "verify", user_id=user_id, raise_errors=False)
    token = _token(user)
    return {"token": token, "user": _me(user), "recovery_key": recovery_key}


def _me(user: dict) -> dict[str, object]:
    return {
        **public_user_dict(user),
        "is_admin": is_admin(user),
        "email_verified": bool(user.get("email_verified_at")),
        "has_recovery_key": bool(user.get("recovery_key_hash")),
        "has_password": bool(user.get("password_hash")),
        "watch_new": unseen_watch_leads(user["id"]),
        "follow_ups_due": follow_ups_due(user["id"]),
    }


def _token(user: dict) -> str:
    return create_access_token(user["id"], user["email"], version=int(user.get("auth_version") or 0))


NO_ACCOUNT_HASH = hash_password(secrets.token_hex(16))


@app.post("/api/auth/login")
async def auth_login(payload: LoginRequest, request: Request) -> dict[str, object]:
    ip = _client_ip(request)
    ratelimit.check("login", ip)
    ratelimit.check("login", f"email:{payload.email.strip().lower()}")
    user = get_user_by_email(payload.email)
    # Check a password either way, so the answer time does not show which emails have an account.
    stored = (user or {}).get("password_hash") or NO_ACCOUNT_HASH
    # In a thread: hashing is slow on purpose and must not hold up other visitors.
    if not await asyncio.to_thread(verify_password, payload.password, stored) or not user:
        if user:
            log_activity("login_failed", user_id=user["id"], ip_hash=hash_ip(ip))
        raise HTTPException(status_code=401, detail="Invalid email or password.")
    if user.get("status") == "suspended":
        raise HTTPException(
            status_code=403,
            detail="This account is suspended. Contact support@toolyconvert.com if you think this is a mistake.",
        )
    if needs_rehash(stored):
        upgrade_password_hash(user["id"], await asyncio.to_thread(hash_password, payload.password))
    record_login(user["id"])
    log_activity("login", user_id=user["id"], ip_hash=hash_ip(ip))
    token = _token(user)
    return {"token": token, "user": _me(user)}


@app.get("/api/auth/me")
async def auth_me(request: Request) -> dict[str, object]:
    user = _require_user(request)
    return {"user": _me(user)}


@app.post("/api/billing/select-plan")
async def select_plan(payload: SelectPlanRequest, request: Request) -> dict[str, object]:
    if not _dev_grants_enabled():
        raise HTTPException(status_code=403, detail="Lead credits are bought as credit packs on the pricing page.")
    user = _require_user(request)
    cfg = PLAN_CONFIGS.get(payload.plan)
    if not cfg:
        raise HTTPException(status_code=400, detail="Unknown plan tier.")
    updated = update_user_plan_and_credits(
        user["id"],
        plan=payload.plan,
        credits_total=int(cfg["credits"]),
        reset_used=True,
        billing_status="trial" if payload.plan == "free_trial" else "beta_activated",
    )
    if not updated:
        raise HTTPException(status_code=404, detail="User not found.")
    return {
        "user": public_user_dict(updated),
        "message": f"{cfg['label']} plan activated with {cfg['credits']:,} lead credits (pre-gateway beta access).",
    }


@app.post("/api/billing/grant-credits")
async def claim_beta_credits(payload: GrantCreditsRequest, request: Request) -> dict[str, object]:
    if not _dev_grants_enabled():
        raise HTTPException(status_code=403, detail="Lead credits are bought as credit packs on the pricing page.")
    user = _require_user(request)
    updated = grant_user_credits(user["id"], payload.credits)
    if not updated:
        raise HTTPException(status_code=404, detail="User not found.")
    return {
        "user": public_user_dict(updated),
        "message": f"Added {payload.credits} credits to your account.",
    }


@app.get("/api/usage")
async def usage_stats() -> dict[str, int]:
    return get_usage_stats()


XLSX_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"


def _download(run: dict[str, object], fmt: str, name: str) -> Response:
    data = build_xlsx_bytes(run) if fmt == "xlsx" else build_csv_bytes(run)
    return Response(
        content=data,
        media_type=XLSX_TYPE if fmt == "xlsx" else "text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{name}.{fmt}"'},
    )


@app.get("/api/sample-export")
def download_sample(format: str = Query(default="xlsx", pattern="^(csv|xlsx)$")) -> Response:
    # Always the fixed made-up sample: never another customer's real leads.
    return _download(sample_run(), format, "toolyconvert-leads-sample")


@app.get("/api/categories")
async def get_categories() -> dict[str, object]:
    return {
        "categories": [
            {
                "id": c["id"],
                "label": c["label"],
                "description": c["description"],
                "default_pitch": c["default_pitch"],
            }
            for c in CATEGORY_CATALOG
        ],
        "trades": trade_names(),
    }


@app.post("/api/geocode-preview", response_model=GeocodePreviewResponse)
async def preview_location(payload: GeocodePreviewRequest, request: Request) -> GeocodePreviewResponse:
    ratelimit.check("geocode", _client_ip(request))
    return await geocode_location(payload.country, payload.city, payload.area or "", payload.region or "")


@app.post("/api/places/suggest")
async def suggest_places(payload: PlaceSuggestRequest, request: Request) -> dict[str, object]:
    ratelimit.check("suggest", _client_ip(request))
    return await places.suggest(
        payload.query, payload.kind, payload.country, payload.city, payload.region, payload.session
    )


@app.post("/api/places/nearby")
async def nearby_city(payload: NearbyCityRequest, request: Request) -> dict[str, object]:
    """POST, so the visitor's position never appears in a URL or an access log. It is not saved."""
    ratelimit.check("suggest", _client_ip(request))
    return {"city": await asyncio.to_thread(places.nearest_city, payload.lat, payload.lon)}


@app.post("/api/runs")
async def start_run(
    payload: CreateRunRequest,
    request: Request,
) -> dict[str, object]:
    user = _get_optional_user(request)
    ratelimit.check("search", user["id"] if user else _client_ip(request))
    guest_hash = ""
    if user is None:
        guest_hash = _guest_hash(request)
        if guest_trial_used(guest_hash):
            raise HTTPException(status_code=401, detail=GUEST_TRIAL_MESSAGE)
        remaining = GUEST_MAX_LEADS
    else:
        if (
            os.getenv("REQUIRE_EMAIL_VERIFICATION") == "1"
            and (mailer.available() or google_auth.available())
            and user.get("plan") == "free_trial"
            and not user.get("email_verified_at")
        ):
            how = (
                "enter the 6-digit code we emailed you."
                if mailer.available()
                else "press Confirm with Google at the top of this page."
            )
            raise HTTPException(
                status_code=403,
                detail=f"Please confirm your email first: {how} This keeps free credits for real people.",
            )
        remaining = int(user.get("credits_total", 0)) - int(user.get("credits_used", 0))
        on_hold = credits_on_hold(user["id"]) if remaining > 0 else 0
        if 0 < remaining <= on_hold:
            raise HTTPException(
                status_code=402,
                detail="Your remaining credits are kept for searches that are still running. "
                "Wait for them to finish, or buy a credit pack.",
            )
        remaining -= on_hold
        if remaining <= 0:
            raise HTTPException(
                status_code=402,
                detail="You have used all your lead credits. Buy a credit pack to keep finding new businesses.",
            )

    if payload.category == "custom" and not (payload.custom_keyword or "").strip():
        raise HTTPException(
            status_code=422,
            detail="Please enter a custom business keyword when selecting Custom Niche.",
        )

    effective_payload = payload
    cap = payload.target_count
    if user is None:
        cap = min(cap, GUEST_MAX_LEADS)
    elif user.get("plan") == "free_trial":
        cap = min(cap, 20)
    else:
        # 1 credit = 1 lead: never search for more than the credits left.
        cap = min(cap, remaining)
    if cap != payload.target_count:
        effective_payload = payload.model_copy(update={"target_count": max(1, cap)})

    run_id = str(uuid.uuid4())
    now = utc_now()
    create_run(
        {
            "id": run_id,
            "user_id": user["id"] if user else "",
            "category": effective_payload.category,
            "custom_keyword": effective_payload.custom_keyword or "",
            "country": effective_payload.country,
            "city": effective_payload.city,
            "area": effective_payload.area or "",
            "radius_km": effective_payload.radius_km,
            "target_count": effective_payload.target_count,
            "freshness_mode": effective_payload.freshness_mode,
            "require_phone_or_email": effective_payload.require_phone_or_email,
            "only_missing_website": effective_payload.only_missing_website,
            "pitch_goal": effective_payload.pitch_goal,
            "sender_name": effective_payload.sender_name,
            "sender_company": effective_payload.sender_company,
            "status": "queued",
            "progress_pct": 2,
            "current_stage": "Initializing search job",
            "logs": [{"ts": now, "message": "Job validated and queued."}],
            "created_at": now,
            "request_payload": effective_payload.model_dump(),
        }
    )
    if user is None and not claim_guest_trial(guest_hash, run_id):
        delete_run(run_id)
        raise HTTPException(status_code=401, detail=GUEST_TRIAL_MESSAGE)
    log_activity(
        "search_started",
        user_id=user["id"] if user else None,
        ip_hash=guest_hash or None,
        detail={
            "run_id": run_id,
            "category": effective_payload.custom_keyword or effective_payload.category,
            "city": effective_payload.city,
            "country": effective_payload.country,
            "target": effective_payload.target_count,
            "guest": user is None,
        },
    )
    # The search itself runs in the worker process (worker.py), never here.
    return {"run_id": run_id, "status": "queued"}


@app.get("/api/runs")
async def get_runs(request: Request) -> dict[str, object]:
    viewer = _get_optional_user(request)
    if viewer:
        return {"runs": list_runs(limit=100, user_id=viewer["id"])}
    rid = guest_run_id(_guest_hash(request))
    run = get_run(rid) if rid else None
    if not run:
        return {"runs": []}
    run.pop("leads", None)
    return {"runs": [run]}


@app.get("/api/runs/{run_id}")
async def get_run_detail(run_id: str, request: Request) -> dict[str, object]:
    run = get_run(run_id)
    if not run:
        raise HTTPException(status_code=404, detail="Run not found")
    viewer = _get_optional_user(request)
    _assert_run_access(run, viewer, request)
    seen = redact_run_for_viewer(run, viewer)
    seen["leads"] = [x if x["locked"] else _public_lead(x) for x in seen["leads"]]
    seen["peers"] = peers(run["leads"])
    return seen


def _public_lead(lead: dict) -> dict[str, object]:
    """A lead as the page gets it: with the findings instead of the raw website check."""
    return {**{k: v for k, v in lead.items() if k != "site_audit"}, "analysis": analyse(lead)}


@app.get("/api/pipeline")
async def pipeline(request: Request) -> dict[str, object]:
    return get_pipeline(_require_user(request)["id"])


@app.get("/api/leads/{lead_id}/proposal")
async def lead_proposal(lead_id: str, request: Request) -> dict[str, object]:
    lead = get_lead(lead_id)
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")
    _assert_lead_unlocked(lead, request)
    ctx = lead.get("run_context") or {}
    return proposal(
        lead,
        ctx.get("pitch_goal") or "Local digital growth",
        ctx.get("sender_name") or "",
        ctx.get("sender_company") or "",
    )


@app.get("/api/runs/{run_id}/stream")
async def stream_run(run_id: str, request: Request, token: str = Query(default="")) -> StreamingResponse:
    # EventSource cannot send headers, so signed-in users pass ?token=.
    first = get_run(run_id)
    if not first:
        raise HTTPException(status_code=404, detail="Run not found")
    _assert_run_access(first, _get_optional_user(request, token_query=token), request)

    async def event_gen():
        last_payload = ""
        started = asyncio.get_running_loop().time()

        while True:
            run = get_run(run_id)
            if not run:
                yield f"event: error\ndata: {json.dumps({'detail': 'Run not found'})}\n\n"
                break
            snapshot = {
                "id": run["id"],
                "status": run["status"],
                "progress_pct": run["progress_pct"],
                "current_stage": run["current_stage"],
                "resolved_location": run["resolved_location"],
                "logs": run["logs"],
                "error_message": run["error_message"],
                "lead_count": len(run.get("leads", [])),
                "queue_position": queue_position(run_id) if run["status"] == "queued" else 0,
            }
            if run["status"] == "queued" and snapshot["queue_position"]:
                snapshot["current_stage"] = f"Waiting in line: {snapshot['queue_position']} search(es) ahead of you"
            encoded = json.dumps(snapshot)
            if encoded != last_payload:
                last_payload = encoded
                yield f"data: {encoded}\n\n"
            if run["status"] in ("completed", "failed"):
                break
            if asyncio.get_running_loop().time() - started > 600:
                break  # the page re-opens the stream or polls the run
            await asyncio.sleep(1.0)

    return StreamingResponse(
        event_gen(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "Connection": "keep-alive"},
    )


def _assert_lead_unlocked(lead: dict, request: Request) -> None:
    viewer = _get_optional_user(request)
    owner = (lead.get("run_context") or {}).get("user_id") or ""
    if not _can_access_run(lead["run_id"], owner, viewer, request):
        raise HTTPException(status_code=404, detail="Lead not found")
    run = get_run(lead["run_id"])
    if run and is_lead_locked_in_run(run, lead["id"], viewer):
        raise HTTPException(
            status_code=402,
            detail="This business is blurred on the free plan. Buy any credit pack to see its full contact details.",
        )


@app.get("/api/leads/{lead_id}")
async def get_lead_detail(lead_id: str, request: Request) -> dict[str, object]:
    lead = get_lead(lead_id)
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")
    _assert_lead_unlocked(lead, request)
    run = get_run(lead["run_id"]) or {}
    return {**_public_lead(lead), "peers": peers(run.get("leads") or [])}


@app.patch("/api/leads/{lead_id}")
async def patch_lead(lead_id: str, payload: LeadUpdateRequest, request: Request) -> dict[str, object]:
    existing = get_lead(lead_id)
    if not existing:
        raise HTTPException(status_code=404, detail="Lead not found")
    _assert_lead_unlocked(existing, request)
    return _public_lead(update_lead(lead_id, payload.model_dump(exclude_none=True)) or existing)


@app.post("/api/leads/{lead_id}/outreach")
async def record_outreach(lead_id: str, payload: OutreachLogRequest, request: Request) -> dict[str, object]:
    existing = get_lead(lead_id)
    if not existing:
        raise HTTPException(status_code=404, detail="Lead not found")
    _assert_lead_unlocked(existing, request)
    updated = log_outreach(
        lead_id,
        channel=payload.channel,
        recipient=payload.recipient,
        subject=payload.subject or "",
        message=payload.message,
    )
    return _public_lead(updated or existing)


@app.post("/api/leads/{lead_id}/regenerate")
async def regenerate_lead_drafts(
    lead_id: str,
    request: Request,
    tone: str = Query(default="consultative", pattern="^(consultative|casual|ultra_short)$"),
) -> dict[str, object]:
    existing = get_lead(lead_id)
    if not existing:
        raise HTTPException(status_code=404, detail="Lead not found")
    _assert_lead_unlocked(existing, request)
    ctx = existing.get("run_context") or {}
    drafts = regenerate_outreach_for_tone(
        existing,
        tone=tone,
        pitch_goal=ctx.get("pitch_goal") or "Local digital growth & direct lead capture",
        sender_name=ctx.get("sender_name") or NO_NAME,
        sender_company=ctx.get("sender_company") or NO_COMPANY,
    )
    return _public_lead(update_lead(lead_id, drafts) or existing)


@app.post("/api/leads/{lead_id}/enrich")
async def enrich_single_lead(lead_id: str, request: Request) -> dict[str, object]:
    existing = get_lead(lead_id)
    if not existing:
        raise HTTPException(status_code=404, detail="Lead not found")
    _assert_lead_unlocked(existing, request)
    viewer = _get_optional_user(request)
    if not (viewer and PLAN_CONFIGS.get(viewer.get("plan", ""), {}).get("can_deep_scan")):
        raise HTTPException(status_code=402, detail="Deep website scan is included with any credit pack.")
    ratelimit.check("deep_scan", viewer["id"])
    ctx = existing.get("run_context") or {}
    sender = {
        "pitch_goal": ctx.get("pitch_goal") or "Local digital growth & direct lead capture",
        "sender_name": ctx.get("sender_name") or NO_NAME,
        "sender_company": ctx.get("sender_company") or NO_COMPANY,
    }
    enriched = await deep_enrich_single_lead(existing, **sender)
    keys = ["contact_name", "email", "phone"]
    # Messages the customer has edited or restyled stay as they are.
    drafts = ("personalized_email_subject", "personalized_email_body", "personalized_whatsapp")
    untouched = write_messages(existing, tone="consultative", **sender)
    if all(existing.get(k) == untouched[k] for k in drafts):
        keys += drafts
    updated = update_lead(lead_id, {k: enriched.get(k, "") for k in keys}, checked=enriched)
    return _public_lead(updated or existing)


@app.get("/api/leads/{lead_id}/sequence")
async def get_lead_sequence(lead_id: str, request: Request) -> dict[str, object]:
    existing = get_lead(lead_id)
    if not existing:
        raise HTTPException(status_code=404, detail="Lead not found")
    _assert_lead_unlocked(existing, request)
    ctx = existing.get("run_context") or {}
    seq = generate_followup_sequence(
        existing,
        pitch_goal=ctx.get("pitch_goal") or "Local digital growth & direct lead capture",
        sender_name=ctx.get("sender_name") or NO_NAME,
        sender_company=ctx.get("sender_company") or NO_COMPANY,
    )
    return {"lead_id": lead_id, "sequence": seq}


@app.post("/api/leads/bulk-status")
async def bulk_status_update(payload: BulkStatusRequest, request: Request) -> dict[str, int]:
    viewer = _require_user(request)
    owned = [
        lid
        for lid in payload.lead_ids
        if (lead := get_lead(lid)) and (lead.get("run_context") or {}).get("user_id") == viewer["id"]
    ]
    updated = bulk_update_lead_status(owned, payload.status)
    return {"updated": updated}


@app.get("/api/runs/{run_id}/export")
async def export_run(
    run_id: str,
    request: Request,
    format: str = Query(default="csv", pattern="^(csv|xlsx)$"),
    ids: str = Query(default=""),
) -> Response:
    run = get_run(run_id)
    if not run:
        raise HTTPException(status_code=404, detail="Run not found")

    viewer = _get_optional_user(request)
    _assert_run_access(run, viewer, request)
    limit = get_unlocked_limit_for_viewer(viewer)
    can_xlsx = bool(viewer and PLAN_CONFIGS.get(viewer.get("plan", ""), {}).get("can_export_xlsx"))

    if format == "xlsx" and not can_xlsx:
        raise HTTPException(
            status_code=402,
            detail="Excel (.xlsx) export is included with any credit pack.",
        )

    unlocked_leads = list(run.get("leads", []))[:limit]
    if ids.strip():
        id_set = {x.strip() for x in ids.split(",") if x.strip()}
        unlocked_leads = [l for l in unlocked_leads if l.get("id") in id_set]
    run = {**run, "leads": unlocked_leads}

    if viewer:
        log_activity("export", user_id=viewer["id"], detail={"run_id": run_id, "format": format, "rows": len(unlocked_leads)})
    what = run.get("custom_keyword") or run["category"]
    slug = re.sub(r"[^a-z0-9]+", "-", f"{what}-{run['city']}-{str(run.get('created_at') or '')[:10]}".lower()).strip("-")
    return _download(run, format, f"leads-{slug}")


# ---------------------------------------------------------------- billing


@app.get("/api/billing/packs")
async def billing_packs() -> dict[str, object]:
    return {
        "packs": billing.public_packs(),
        "currencies": list(billing.CURRENCIES),
        "checkout_enabled": billing.is_configured(),
        "test_mode": billing.is_test_mode(),
        "discount_percent": billing.DISCOUNT_PERCENT if billing.discount_active() else 0,
        "discount_ends": billing.DISCOUNT_ENDS.date().isoformat(),
        "free_signup_credits": PLAN_CONFIGS["free_trial"]["credits"],
        "free_unlocked_per_search": PLAN_CONFIGS["free_trial"]["unlocked_per_run"],
        "guest_max_leads": GUEST_MAX_LEADS,
    }


@app.post("/api/billing/orders")
async def billing_create_order(payload: CreateOrderRequest, request: Request) -> dict[str, object]:
    user = _require_user(request)
    ratelimit.check("order", user["id"])
    if not billing.is_configured() or not billing.test_checkout_allowed(user["email"]):
        raise HTTPException(status_code=503, detail="Payments are not available yet. Please try again later.")
    pack = billing.get_pack(payload.pack_id)
    if not pack or payload.currency not in billing.CURRENCIES:
        raise HTTPException(status_code=400, detail="Unknown credit pack.")
    amount = billing.price_for(pack, payload.currency)
    try:
        order = await billing.create_order(
            amount=amount,
            currency=payload.currency,
            receipt=f"leads-{pack['id']}-{user['id'][:8]}",
            notes={"user_id": user["id"], "pack_id": pack["id"], "product": "toolyconvert-leads"},
        )
    except billing.RazorpayError as exc:
        print(f"[billing] {exc}")
        raise HTTPException(status_code=502, detail="Could not start the payment. Please try again.") from exc
    create_payment_order(
        user_id=user["id"],
        pack_id=pack["id"],
        credits=int(pack["credits"]),
        amount=amount,
        currency=payload.currency,
        razorpay_order_id=order["id"],
        is_test=billing.is_test_mode(),
    )
    return {
        "key_id": billing.key_id(),
        "order_id": order["id"],
        "amount": amount,
        "currency": payload.currency,
        "name": "Toolyconvert Leads",
        "description": f"{pack['label']} pack - {pack['credits']} lead credits",
        "prefill": {"name": user.get("name", ""), "email": user.get("email", "")},
    }


@app.post("/api/billing/verify")
async def billing_verify(payload: VerifyPaymentRequest, request: Request) -> dict[str, object]:
    user = _require_user(request)
    order = get_payment_order(payload.razorpay_order_id)
    if not order or order["user_id"] != user["id"]:
        raise HTTPException(status_code=404, detail="Payment not found.")
    if not billing.verify_checkout_signature(
        payload.razorpay_order_id, payload.razorpay_payment_id, payload.razorpay_signature
    ):
        raise HTTPException(status_code=400, detail="Payment could not be verified.")
    if mark_order_paid(payload.razorpay_order_id, payload.razorpay_payment_id):
        _log_payment(order, "checkout")
    fresh = get_user_by_id(user["id"]) or user
    return {
        "user": _me(fresh),
        "credits_added": order["credits"],
        "message": f"Payment received. {order['credits']:,} lead credits added to your account.",
    }


@app.post("/api/billing/failed")
async def billing_failed(payload: FailedPaymentRequest, request: Request) -> dict[str, str]:
    user = _require_user(request)
    order = get_payment_order(payload.razorpay_order_id)
    if order and order["user_id"] == user["id"]:
        mark_order_failed(payload.razorpay_order_id)
    return {"status": "ok"}


@app.get("/api/billing/history")
async def billing_history(request: Request) -> dict[str, object]:
    user = _require_user(request)
    return {"payments": list_payment_orders(user["id"])}


@app.post("/api/billing/webhook")
async def billing_webhook(request: Request) -> dict[str, str]:
    raw = await request.body()
    if not billing.verify_webhook_signature(raw, request.headers.get("x-razorpay-signature", "")):
        raise HTTPException(status_code=400, detail="Invalid signature")
    data = json.loads(raw or b"{}")
    event_type = str(data.get("event", ""))
    event_id = (request.headers.get("x-razorpay-event-id") or billing.hmac_hex("event-id", raw))[:64]
    if not record_billing_event(event_id, event_type, data):
        return {"status": "duplicate"}
    payment = (((data.get("payload") or {}).get("payment") or {}).get("entity")) or {}
    order_id = payment.get("order_id") or ""
    if event_type in ("payment.captured", "order.paid") and order_id and payment.get("id"):
        if mark_order_paid(order_id, payment["id"]):
            order = get_payment_order(order_id)
            if order:
                _log_payment(order, "webhook")
    elif event_type == "payment.failed" and order_id:
        mark_order_failed(order_id)
    return {"status": "ok"}


def _log_payment(order: dict, via: str) -> None:
    log_activity(
        "payment_paid",
        user_id=order["user_id"],
        detail={
            "pack": order.get("pack_id"),
            "credits": order.get("credits"),
            "amount": round(int(order.get("amount", 0)) / 100, 2),
            "currency": order.get("currency"),
            "test": bool(order.get("is_test")),
            "via": via,
        },
    )


EMAIL_RE = re.compile(r"^[^@\s]{1,64}@[^@\s]+\.[^@\s]{2,}$")


# ---------------------------------------------------------------- emailed codes

BAD_CODE = "This code is wrong or has expired. Check the latest email, or ask for a new code."
CODE_SENT = "If an account exists for this email, we have sent a 6-digit code. It expires in 10 minutes."


async def _send_code(email: str, purpose: str, *, user_id: str | None = None, raise_errors: bool = True) -> bool:
    def fail(msg: str) -> bool:
        if raise_errors:
            raise HTTPException(status_code=503, detail=msg)
        return False

    if not mailer.available():
        return fail("Email codes are not available yet. Please contact support@toolyconvert.com.")
    if mail_sent_today() >= mailer.daily_cap():
        print("[mail] daily cap reached", flush=True)
        return fail("We cannot send more emails today. Please try again tomorrow or contact support@toolyconvert.com.")
    code = f"{secrets.randbelow(1_000_000):06d}"
    code_id = store_email_code(email, purpose, code)
    subject, text, html = mailer.code_email(purpose, code, CODE_TTL_SECONDS // 60)
    try:
        await asyncio.to_thread(mailer.send, email, subject, text, html)
    except mailer.MailError as exc:
        delete_email_code(code_id)
        print(f"[mail] send failed: {exc}", flush=True)
        return fail("The email could not be sent. Please try again in a few minutes.")
    record_mail_sent(purpose)
    if user_id:
        log_activity("email_code_sent", user_id=user_id, detail={"purpose": purpose})
    return True


@app.post("/api/auth/code/request")
async def request_email_code(payload: EmailCodeRequest, request: Request) -> dict[str, str]:
    """Sign-in code, password reset code, or (signed in) email confirmation code.
    The answer never says whether an account exists."""
    ip = _client_ip(request)
    if not mailer.available():
        raise HTTPException(status_code=503, detail="Email codes are switched off. Use your recovery key, or contact support@toolyconvert.com.")
    if payload.purpose == "verify":
        user = _require_user(request)
        if user.get("email_verified_at"):
            return {"status": "already_verified", "message": "Your email is already confirmed."}
        ratelimit.check("code_ip", ip)
        ratelimit.check("code_email", user["email"])
        await _send_code(user["email"], "verify", user_id=user["id"])
        return {"status": "sent", "message": f"We sent a 6-digit code to {user['email']}."}

    if not EMAIL_RE.match(payload.email):
        raise HTTPException(status_code=422, detail="Please enter a valid email address.")
    ratelimit.check("code_ip", ip)
    ratelimit.check("code_email", payload.email)
    user = get_user_by_email(payload.email)
    if user and user.get("status") == "active":
        await _send_code(user["email"], payload.purpose, user_id=user["id"])
    return {"status": "sent", "message": CODE_SENT}


@app.post("/api/auth/code/login")
async def login_with_code(payload: CodeLoginRequest, request: Request) -> dict[str, object]:
    ratelimit.check("code_check", _client_ip(request))
    if not consume_email_code(payload.email, "login", payload.code):
        raise HTTPException(status_code=422, detail=BAD_CODE)
    user = get_user_by_email(payload.email)
    if not user or user.get("status") != "active":
        raise HTTPException(status_code=422, detail=BAD_CODE)
    mark_email_verified(user["id"])
    record_login(user["id"])
    log_activity("login", user_id=user["id"], ip_hash=hash_ip(_client_ip(request)), detail={"method": "email_code"})
    user = get_user_by_id(user["id"]) or user
    return {"token": _token(user), "user": _me(user)}


async def _change_password(user: dict, password: str) -> None:
    problem = signup_guard.password_problem(password, user["email"])
    if problem:
        raise HTTPException(status_code=422, detail=problem)
    set_user_password(user["id"], await asyncio.to_thread(hash_password, password))


@app.post("/api/auth/password/reset")
async def reset_password(payload: PasswordResetRequest, request: Request) -> dict[str, object]:
    ratelimit.check("code_check", _client_ip(request))
    if not consume_email_code(payload.email, "reset", payload.code):
        raise HTTPException(status_code=422, detail=BAD_CODE)
    user = get_user_by_email(payload.email)
    if not user or user.get("status") != "active":
        raise HTTPException(status_code=422, detail=BAD_CODE)
    await _change_password(user, payload.password)
    mark_email_verified(user["id"])  # the emailed code proved it
    record_login(user["id"])
    log_activity("password_reset", user_id=user["id"], ip_hash=hash_ip(_client_ip(request)))
    user = get_user_by_id(user["id"]) or user
    return {"token": _token(user), "user": _me(user), "message": "Password changed. You are signed in, and other devices were signed out."}


@app.get("/api/auth/options")
async def auth_options() -> dict[str, object]:
    """Tells the pages which ways to sign in and recover exist right now."""
    on = google_auth.available()
    return {
        "email_codes": mailer.available(),
        "google_client_id": google_auth.client_id() if on else "",
        "google_redirect_uri": google_auth.redirect_uri() if on else "",
    }


@app.post("/api/auth/google")
async def google_sign_in(payload: GoogleSignInRequest, request: Request) -> dict[str, object]:
    """Signs in, signs up, or confirms the email of the account that is already signed in."""
    ip = _client_ip(request)
    ratelimit.check("login", ip)
    if not google_auth.available():
        raise HTTPException(status_code=503, detail="Google sign-in is switched off. Please use your email and password.")
    current = _get_optional_user(request)
    try:
        person = await google_auth.sign_in(payload.code, payload.verifier, payload.nonce)
    except google_auth.GoogleError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    if payload.confirm and current and current["email"] != person["email"]:
        raise HTTPException(status_code=409, detail=f"Please choose the Google account for {current['email']}.")
    user = get_user_by_google(person["sub"]) or get_user_by_email(person["email"])
    created = password_removed = False
    if not user:
        if signup_guard.is_throwaway(person["email"]):
            raise HTTPException(status_code=422, detail=signup_guard.THROWAWAY)
        if has_same_inbox(person["email"]):
            raise HTTPException(
                status_code=409,
                detail="You already have an account with another spelling of this email. Please log in with your password.",
            )
        user_id = str(uuid.uuid4())
        create_user(
            {
                "id": user_id,
                "name": person["name"][:80],
                "company": "Independent",
                "email": person["email"],
                "password_hash": "",  # no password can match an empty one
                "plan": "free_trial",
                "credits_total": PLAN_CONFIGS["free_trial"]["credits"],
                "credits_used": 0,
                "billing_status": "trial",
            }
        )
        link_google(user_id, person["sub"], drop_password=False)
        log_activity("signup", user_id=user_id, ip_hash=hash_ip(ip), detail={"method": "google"})
        created = True
    else:
        user_id = user["id"]
        if user.get("status") == "suspended":
            raise HTTPException(
                status_code=403,
                detail="This account is suspended. Contact support@toolyconvert.com if you think this is a mistake.",
            )
        if user.get("google_sub") and user["google_sub"] != person["sub"]:
            raise HTTPException(
                status_code=409,
                detail="This account is linked to a different Google account. Contact support@toolyconvert.com.",
            )
        if not user.get("google_sub"):
            # Someone else may have opened this account with an address that was not theirs. Their
            # password stops working, unless the person is signed in to it right now.
            own = bool(current and current["id"] == user_id)
            password_removed = not user.get("email_verified_at") and bool(user.get("password_hash")) and not own
            link_google(user_id, person["sub"], drop_password=password_removed)
    record_login(user_id)
    log_activity("login", user_id=user_id, ip_hash=hash_ip(ip), detail={"method": "google"})
    user = get_user_by_id(user_id)
    assert user
    return {"token": _token(user), "user": _me(user), "created": created, "password_removed": password_removed}


@app.post("/api/auth/password/recover")
async def recover_with_key(payload: RecoveryResetRequest, request: Request) -> dict[str, object]:
    """Password reset with the recovery key saved at sign-up (no email needed).
    The used key is replaced by a new one, shown once."""
    ip = _client_ip(request)
    ratelimit.check("code_check", ip)
    ratelimit.check("code_email", f"recover:{payload.email}")
    user = recovery_key_matches(payload.email, payload.recovery_key)
    if not user or user.get("status") != "active":
        raise HTTPException(
            status_code=422,
            detail="That email and recovery key do not match. Check the key you saved when you signed up.",
        )
    await _change_password(user, payload.password)
    key = new_recovery_key(user["id"])
    record_login(user["id"])
    log_activity("password_reset", user_id=user["id"], ip_hash=hash_ip(ip), detail={"method": "recovery_key"})
    user = get_user_by_id(user["id"]) or user
    return {"token": _token(user), "user": _me(user), "recovery_key": key}


@app.post("/api/auth/recovery-key")
async def regenerate_recovery_key(payload: NewRecoveryKeyRequest, request: Request) -> dict[str, object]:
    """Signed-in users can make a new key (the old one stops working)."""
    user = _require_user(request)
    ratelimit.check("login", f"email:{user['email']}")
    if not await asyncio.to_thread(verify_password, payload.password, user.get("password_hash", "")):
        raise HTTPException(status_code=401, detail="Your password is not correct.")
    key = new_recovery_key(user["id"])
    log_activity("recovery_key_created", user_id=user["id"])
    return {"recovery_key": key, "user": _me(get_user_by_id(user["id"]) or user)}


@app.post("/api/auth/verify-email")
async def verify_email(payload: VerifyEmailRequest, request: Request) -> dict[str, object]:
    user = _require_user(request)
    ratelimit.check("code_check", _client_ip(request))
    if not user.get("email_verified_at"):
        if not consume_email_code(user["email"], "verify", payload.code):
            raise HTTPException(status_code=422, detail=BAD_CODE)
        mark_email_verified(user["id"])
        log_activity("email_verified", user_id=user["id"])
    return {"user": _me(get_user_by_id(user["id"]) or user)}


# ---------------------------------------------------------------- super admin
from admin import is_admin, router as admin_router  # noqa: E402  (admin imports helpers from here)

# ------------------------------------------------------------------ Lead Watch
# A saved search that re-runs on a schedule (worker.py) and keeps only the
# businesses this account does not have yet. Credits are charged per new lead.


def _own_watch(watch_id: str, user: dict) -> dict:
    watch = get_watch(watch_id)
    if not watch or watch["user_id"] != user["id"]:
        raise HTTPException(status_code=404, detail="Watch not found")
    return watch


def _watch_limit_error(user: dict) -> HTTPException:
    limit = watch_limit(user.get("plan", "free_trial"))
    if user.get("plan") == "free_trial":
        msg = (
            f"The free trial includes {limit} Lead Watch. Buy any credit pack to watch up to "
            f"{watch_limit('credits')} searches."
        )
    else:
        msg = f"You can have up to {limit} active watches. Pause or delete one first."
    return HTTPException(status_code=403, detail=msg)


@app.get("/api/watches")
async def watches_list(request: Request) -> dict[str, object]:
    user = _require_user(request)
    return {
        "watches": list_watches(user["id"]),
        "limit": watch_limit(user.get("plan", "free_trial")),
        "frequencies": list(WATCH_INTERVALS.keys()),
    }


@app.post("/api/watches")
async def watches_create(payload: CreateWatchRequest, request: Request) -> dict[str, object]:
    user = _require_user(request)
    ratelimit.check("watch", user["id"])
    run = get_run(payload.run_id)
    if not run or run.get("user_id") != user["id"]:
        raise HTTPException(status_code=404, detail="Search not found")
    if run.get("status") != "completed":
        raise HTTPException(status_code=409, detail="Wait for this search to finish, then watch it.")
    if count_active_watches(user["id"]) >= watch_limit(user.get("plan", "free_trial")):
        raise _watch_limit_error(user)
    req = get_run_request_payload(payload.run_id) or {}
    if not req:
        raise HTTPException(status_code=409, detail="This search is too old to watch. Run it again, then watch it.")
    req.pop("target_count", None)
    keyword = req.get("custom_keyword") or next(
        (c["label"] for c in CATEGORY_CATALOG if c["id"] == req.get("category")), req.get("category", "")
    )
    place = ", ".join(x for x in (req.get("area"), req.get("city")) if x)
    name = (payload.name or "").strip() or f"{keyword} in {place}"
    watch = create_watch(
        user["id"],
        name=name,
        request_payload=req,
        frequency=payload.frequency,
        max_new_per_run=payload.max_new_per_run,
        source_run_id=payload.run_id,
    )
    log_activity(
        "watch_created",
        user_id=user["id"],
        detail={"watch_id": watch["id"], "run_id": payload.run_id, "frequency": payload.frequency},
    )
    return {"watch": watch}


@app.get("/api/watches/{watch_id}")
async def watches_detail(watch_id: str, request: Request) -> dict[str, object]:
    user = _require_user(request)
    watch = _own_watch(watch_id, user)
    return {"watch": watch, "runs": list_watch_runs(watch_id)}


@app.patch("/api/watches/{watch_id}")
async def watches_update(watch_id: str, payload: UpdateWatchRequest, request: Request) -> dict[str, object]:
    user = _require_user(request)
    ratelimit.check("watch", user["id"])
    watch = _own_watch(watch_id, user)
    updates = payload.model_dump(exclude_none=True)
    if updates.get("status") == "active" and watch["status"] != "active":
        if count_active_watches(user["id"]) >= watch_limit(user.get("plan", "free_trial")):
            raise _watch_limit_error(user)
        remaining = int(user.get("credits_total", 0)) - int(user.get("credits_used", 0))
        if remaining <= 0:
            raise HTTPException(status_code=402, detail="Buy a credit pack first: this watch needs credits for new leads.")
    updated = update_watch(watch_id, updates)
    log_activity("watch_updated", user_id=user["id"], detail={"watch_id": watch_id, **updates})
    return {"watch": updated}


@app.delete("/api/watches/{watch_id}")
async def watches_delete(watch_id: str, request: Request) -> dict[str, str]:
    user = _require_user(request)
    _own_watch(watch_id, user)
    delete_watch(watch_id)
    log_activity("watch_deleted", user_id=user["id"], detail={"watch_id": watch_id})
    return {"status": "deleted"}


@app.post("/api/watches/{watch_id}/check")
async def watches_check_now(watch_id: str, request: Request) -> dict[str, object]:
    user = _require_user(request)
    ratelimit.check("watch", user["id"])
    _own_watch(watch_id, user)
    run_id, reason = start_watch_run(watch_id, manual=True)
    if not run_id:
        raise HTTPException(status_code=409, detail=reason)
    log_activity("watch_checked", user_id=user["id"], detail={"watch_id": watch_id, "run_id": run_id})
    return {"run_id": run_id, "watch": get_watch(watch_id)}


@app.post("/api/watches/{watch_id}/seen")
async def watches_seen(watch_id: str, request: Request) -> dict[str, str]:
    user = _require_user(request)
    _own_watch(watch_id, user)
    mark_watch_seen(watch_id)
    return {"status": "ok"}


app.include_router(admin_router)

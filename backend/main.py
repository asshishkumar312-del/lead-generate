from __future__ import annotations

import asyncio
import json
import os
import re
import uuid
from contextlib import asynccontextmanager

from fastapi import BackgroundTasks, FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response, StreamingResponse

from auth import (
    PLAN_CONFIGS,
    create_access_token,
    decode_access_token,
    get_unlocked_limit_for_viewer,
    hash_password,
    is_lead_locked_in_run,
    public_user_dict,
    redact_run_for_viewer,
    verify_password,
)
from crawler import deep_enrich_single_lead, execute_crawl_run, geocode_location
from exporter import build_csv_bytes, build_xlsx_bytes
from models import (
    BulkStatusRequest,
    CreateRunRequest,
    GeocodePreviewRequest,
    GeocodePreviewResponse,
    GrantCreditsRequest,
    LeadUpdateRequest,
    LoginRequest,
    OutreachLogRequest,
    RegisterRequest,
    SelectPlanRequest,
)
from outreach import CATEGORY_CATALOG, generate_followup_sequence, regenerate_outreach_for_tone
from storage import (
    bulk_update_lead_status,
    create_run,
    create_user,
    get_lead,
    get_run,
    get_run_request_payload,
    get_usage_stats,
    get_user_by_email,
    get_user_by_id,
    grant_user_credits,
    init_db,
    list_runs,
    log_outreach,
    mark_run_started,
    update_lead,
    update_user_plan_and_credits,
    utc_now,
)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="Vantage Lead Studio API",
    version="1.0.0",
    lifespan=lifespan,
)
init_db()

_raw_origins = os.getenv("ALLOWED_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000")
_origins = [o.strip() for o in _raw_origins.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_origins,
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials="*" not in _origins,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
async def health() -> dict[str, str]:
    return {"status": "ok", "service": "vantage-lead-studio"}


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
    return get_user_by_id(str(payload["sub"]))


def _require_user(request: Request, token_query: str = "") -> dict:
    user = _get_optional_user(request, token_query)
    if not user:
        raise HTTPException(
            status_code=401,
            detail="Please sign in or create a free account to access your workspace and credits.",
        )
    return user


@app.post("/api/auth/register")
async def auth_register(payload: RegisterRequest) -> dict[str, object]:
    if get_user_by_email(payload.email):
        raise HTTPException(status_code=409, detail="An account with this email already exists. Please log in.")
    user_id = f"usr_{uuid.uuid4().hex[:12]}"
    user = create_user(
        {
            "id": user_id,
            "name": payload.name,
            "company": payload.company or "Independent",
            "email": payload.email,
            "password_hash": hash_password(payload.password),
            "plan": "free_trial",
            "credits_total": PLAN_CONFIGS["free_trial"]["credits"],
            "credits_used": 0,
            "billing_status": "trial",
        }
    )
    token = create_access_token(user_id, user["email"])
    return {"token": token, "user": public_user_dict(user)}


@app.post("/api/auth/login")
async def auth_login(payload: LoginRequest) -> dict[str, object]:
    user = get_user_by_email(payload.email)
    if not user or not verify_password(payload.password, user.get("password_hash", "")):
        raise HTTPException(status_code=401, detail="Invalid email or password.")
    token = create_access_token(user["id"], user["email"])
    return {"token": token, "user": public_user_dict(user)}


@app.get("/api/auth/me")
async def auth_me(request: Request) -> dict[str, object]:
    user = _require_user(request)
    return {"user": public_user_dict(user)}


@app.post("/api/billing/select-plan")
async def select_plan(payload: SelectPlanRequest, request: Request) -> dict[str, object]:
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


@app.get("/api/sample-export")
async def download_sample_xlsx() -> Response:
    runs = list_runs(limit=10)
    target_run = None
    for r in runs:
        if r.get("status") == "completed" and (r.get("lead_count") or 0) > 0:
            target_run = get_run(r["id"])
            break
    if not target_run:
        target_run = {
            "id": "sample",
            "category": "Restaurants & Dining",
            "city": "Austin",
            "country": "United States",
            "resolved_location": "South Congress, Austin, United States",
            "radius_km": 5,
            "pitch_goal": "Direct table reservation & zero-commission online ordering",
            "sender_name": "Alex",
            "sender_company": "Northline Digital",
            "leads": [
                {
                    "business_name": "Bouldin Creek Cafe",
                    "category": "Restaurants & Dining",
                    "sub_category": "Cafe / Bistro",
                    "contact_name": "Management Team",
                    "phone": "+1-512-416-1601",
                    "whatsapp_number": "15124161601",
                    "email": "info@bouldincreek.com",
                    "website": "https://bouldincreekcafe.com",
                    "address": "1900 S 1st St, Austin, TX",
                    "city": "Austin",
                    "country": "United States",
                    "lead_score": 86,
                    "status": "new",
                    "recommended_channel": "whatsapp",
                    "approach_strategy": "Lead with commission-free direct table reservation flow.",
                    "personalized_email_subject": "Quick reservation idea for Bouldin Creek Cafe",
                    "personalized_email_body": "Hi Bouldin Creek Cafe team, ...",
                    "personalized_whatsapp": "Hi Bouldin Creek Cafe team, Alex from Northline Digital here...",
                    "instagram": "",
                    "linkedin": "",
                    "notes": "",
                }
            ],
        }
    data = build_xlsx_bytes(target_run)
    return Response(
        content=data,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": 'attachment; filename="vantage-sample-leads.xlsx"'},
    )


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
        ]
    }


@app.post("/api/geocode-preview", response_model=GeocodePreviewResponse)
async def preview_location(payload: GeocodePreviewRequest) -> GeocodePreviewResponse:
    return await geocode_location(payload.country, payload.city, payload.area or "")


@app.post("/api/runs")
async def start_run(
    payload: CreateRunRequest,
    background_tasks: BackgroundTasks,
    request: Request,
) -> dict[str, object]:
    user = _require_user(request)
    remaining = int(user.get("credits_total", 0)) - int(user.get("credits_used", 0))
    if remaining <= 0:
        raise HTTPException(
            status_code=402,
            detail="You have used all available lead credits. Upgrade to Starter or Growth to continue finding businesses.",
        )

    if payload.category == "custom" and not (payload.custom_keyword or "").strip():
        raise HTTPException(
            status_code=422,
            detail="Please enter a custom business keyword when selecting Custom Niche.",
        )

    effective_payload = payload
    if user.get("plan") == "free_trial" and payload.target_count > 20:
        effective_payload = payload.model_copy(update={"target_count": 20})

    run_id = uuid.uuid4().hex[:10]
    now = utc_now()
    create_run(
        {
            "id": run_id,
            "user_id": user["id"],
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
    if not os.getenv("VERCEL"):
        mark_run_started(run_id)
        background_tasks.add_task(execute_crawl_run, run_id, effective_payload)
    return {"run_id": run_id, "status": "queued"}


@app.get("/api/runs")
async def get_runs(request: Request) -> dict[str, object]:
    viewer = _get_optional_user(request)
    all_runs = list_runs(limit=30)
    if viewer:
        uid = viewer["id"]
        filtered = [r for r in all_runs if not r.get("user_id") or r.get("user_id") == uid]
    else:
        filtered = [r for r in all_runs if not r.get("user_id")]
    return {"runs": filtered[:25]}


@app.get("/api/runs/{run_id}")
async def get_run_detail(run_id: str, request: Request) -> dict[str, object]:
    run = get_run(run_id)
    if not run:
        raise HTTPException(status_code=404, detail="Run not found")
    viewer = _get_optional_user(request)
    return redact_run_for_viewer(run, viewer)


@app.get("/api/runs/{run_id}/stream")
async def stream_run(run_id: str) -> StreamingResponse:
    async def event_gen():
        last_payload = ""
        crawl_task = None
        initial_run = get_run(run_id)
        if initial_run and initial_run.get("status") == "queued" and mark_run_started(run_id):
            req_data = get_run_request_payload(run_id)
            if req_data:
                crawl_task = asyncio.create_task(execute_crawl_run(run_id, CreateRunRequest(**req_data)))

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
            }
            encoded = json.dumps(snapshot)
            if encoded != last_payload:
                last_payload = encoded
                yield f"data: {encoded}\n\n"
            if run["status"] in ("completed", "failed"):
                if crawl_task:
                    await crawl_task
                break
            await asyncio.sleep(0.5)

    return StreamingResponse(
        event_gen(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "Connection": "keep-alive"},
    )


def _assert_lead_unlocked(lead: dict, request: Request) -> None:
    viewer = _get_optional_user(request)
    run = get_run(lead["run_id"])
    if run and is_lead_locked_in_run(run, lead["id"], viewer):
        raise HTTPException(
            status_code=402,
            detail="This business lead is blurred on the Free Trial. Activate Starter or Growth to unlock full contact details.",
        )


@app.get("/api/leads/{lead_id}")
async def get_lead_detail(lead_id: str, request: Request) -> dict[str, object]:
    lead = get_lead(lead_id)
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")
    _assert_lead_unlocked(lead, request)
    return lead


@app.patch("/api/leads/{lead_id}")
async def patch_lead(lead_id: str, payload: LeadUpdateRequest, request: Request) -> dict[str, object]:
    existing = get_lead(lead_id)
    if not existing:
        raise HTTPException(status_code=404, detail="Lead not found")
    _assert_lead_unlocked(existing, request)
    updated = update_lead(lead_id, payload.model_dump(exclude_none=True))
    return updated  # type: ignore[return-value]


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
    return updated  # type: ignore[return-value]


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
        sender_name=ctx.get("sender_name") or "Alex",
        sender_company=ctx.get("sender_company") or "Vantage Partner",
    )
    updated = update_lead(lead_id, drafts)
    return updated  # type: ignore[return-value]


@app.post("/api/leads/{lead_id}/enrich")
async def enrich_single_lead(lead_id: str, request: Request) -> dict[str, object]:
    existing = get_lead(lead_id)
    if not existing:
        raise HTTPException(status_code=404, detail="Lead not found")
    _assert_lead_unlocked(existing, request)
    ctx = existing.get("run_context") or {}
    enriched = await deep_enrich_single_lead(
        existing,
        pitch_goal=ctx.get("pitch_goal") or "Local digital growth & direct lead capture",
        sender_name=ctx.get("sender_name") or "Alex",
        sender_company=ctx.get("sender_company") or "Vantage Partner",
    )
    # Persist updated contact + signals via update_lead and return hydrated record
    update_payload = {
        "contact_name": enriched.get("contact_name", ""),
        "email": enriched.get("email", ""),
        "phone": enriched.get("phone", ""),
        "personalized_email_subject": enriched.get("personalized_email_subject", ""),
        "personalized_email_body": enriched.get("personalized_email_body", ""),
        "personalized_whatsapp": enriched.get("personalized_whatsapp", ""),
    }
    updated = update_lead(lead_id, update_payload)
    if updated:
        updated["signals"] = enriched.get("signals", updated.get("signals", []))
        updated["lead_score"] = enriched.get("lead_score", updated.get("lead_score", 50))
        updated["approach_strategy"] = enriched.get("approach_strategy", updated.get("approach_strategy", ""))
        updated["instagram"] = enriched.get("instagram", updated.get("instagram", ""))
        updated["linkedin"] = enriched.get("linkedin", updated.get("linkedin", ""))
        updated["facebook"] = enriched.get("facebook", updated.get("facebook", ""))
        updated["whatsapp_number"] = enriched.get("whatsapp_number", updated.get("whatsapp_number", ""))
    return updated or existing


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
        sender_name=ctx.get("sender_name") or "Alex",
        sender_company=ctx.get("sender_company") or "Vantage Partner",
    )
    return {"lead_id": lead_id, "sequence": seq}


@app.post("/api/leads/bulk-status")
async def bulk_status_update(payload: BulkStatusRequest) -> dict[str, int]:
    updated = bulk_update_lead_status(payload.lead_ids, payload.status)
    return {"updated": updated}


@app.get("/api/runs/{run_id}/export")
async def export_run(
    run_id: str,
    request: Request,
    format: str = Query(default="csv", pattern="^(csv|xlsx)$"),
    ids: str = Query(default=""),
    token: str = Query(default=""),
) -> Response:
    run = get_run(run_id)
    if not run:
        raise HTTPException(status_code=404, detail="Run not found")

    viewer = _get_optional_user(request, token_query=token)
    limit = get_unlocked_limit_for_viewer(viewer)
    can_xlsx = bool(viewer and PLAN_CONFIGS.get(viewer.get("plan", ""), {}).get("can_export_xlsx"))

    if format == "xlsx" and not can_xlsx:
        raise HTTPException(
            status_code=402,
            detail="Multi-tab Excel (.xlsx) exports require a Starter, Growth, or Agency Scale plan.",
        )

    unlocked_leads = list(run.get("leads", []))[:limit]
    if ids.strip():
        id_set = {x.strip() for x in ids.split(",") if x.strip()}
        unlocked_leads = [l for l in unlocked_leads if l.get("id") in id_set]
    run = {**run, "leads": unlocked_leads}

    slug = re.sub(r"[^a-zA-Z0-9_-]+", "-", f"{run['category']}-{run['city']}").strip("-").lower()
    if format == "xlsx":
        data = build_xlsx_bytes(run)
        return Response(
            content=data,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={"Content-Disposition": f'attachment; filename="leads-{slug}.xlsx"'},
        )

    data = build_csv_bytes(run)
    return Response(
        content=data,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="leads-{slug}.csv"'},
    )

"""Super admin API: see how the business is doing and help customers.

Who is an admin: the account's email must be in ADMIN_EMAILS (comma separated)
AND the account must be active. Nothing in the database alone can make
someone an admin, so a leaked or edited row is not enough.

What admins can do, and what they cannot:
- See totals (sign-ups, searches, revenue, queue), every account, its
  searches, payments and activity history.
- Open a customer's search to help with a support request. Every time an
  admin opens one, that is written to the activity log.
- Add or remove credits (a reason is required), suspend or reactivate an
  account, and retry a failed search.
- Admins never see passwords (only hashes exist) and cannot sign in as a
  customer. Every admin action is in the activity log with the admin's email.
"""

from __future__ import annotations

import os
from typing import Literal, Optional

from fastapi import APIRouter, HTTPException, Query, Request
from pydantic import BaseModel, Field

from storage import (
    adjust_user_credits,
    admin_activity,
    admin_list_payments,
    admin_list_runs,
    admin_list_users,
    admin_overview,
    get_run,
    get_user_by_id,
    log_activity,
    requeue_run,
    set_user_status,
    store_email_code,
)

router = APIRouter(prefix="/api/admin", tags=["admin"])


def admin_emails() -> set[str]:
    return {e.strip().lower() for e in os.getenv("ADMIN_EMAILS", "").split(",") if e.strip()}


def is_admin(user: Optional[dict]) -> bool:
    return bool(
        user
        and user.get("status", "active") == "active"
        and (user.get("email") or "").lower() in admin_emails()
    )


def _require_admin(request: Request) -> dict:
    from main import _get_optional_user  # main imports this module at the end

    user = _get_optional_user(request)
    if not is_admin(user):
        # 404, not 403: do not reveal that an admin area exists.
        raise HTTPException(status_code=404, detail="Not found")
    return user  # type: ignore[return-value]


def _public_account(u: dict) -> dict:
    total, used = int(u.get("credits_total", 0)), int(u.get("credits_used", 0))
    return {
        "id": u["id"],
        "name": u.get("name", ""),
        "company": u.get("company", ""),
        "email": u.get("email", ""),
        "plan": u.get("plan", ""),
        "role": "admin" if (u.get("email") or "").lower() in admin_emails() else "user",
        "status": u.get("status", "active"),
        "suspended_reason": u.get("suspended_reason"),
        "credits_total": total,
        "credits_used": used,
        "credits_remaining": max(0, total - used),
        "billing_status": u.get("billing_status", ""),
        "created_at": u.get("created_at"),
        "last_login_at": u.get("last_login_at"),
        "last_seen_at": u.get("last_seen_at"),
    }


@router.get("/me")
async def admin_me(request: Request) -> dict:
    admin = _require_admin(request)
    return {"admin": True, "email": admin["email"]}


@router.get("/overview")
async def overview(request: Request) -> dict:
    _require_admin(request)
    from storage import watch_stats  # local: keeps the import list below unchanged

    return {**admin_overview(), "watches": watch_stats()}


@router.get("/users")
async def users(
    request: Request,
    q: str = Query("", max_length=120),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
) -> dict:
    _require_admin(request)
    return admin_list_users(q, limit, offset)


@router.get("/users/{user_id}")
async def user_detail(user_id: str, request: Request) -> dict:
    _require_admin(request)
    user = get_user_by_id(user_id)
    if not user:
        raise HTTPException(status_code=404, detail="Account not found")
    return {
        "user": _public_account(user),
        "runs": admin_list_runs(limit=50, user_id=user_id),
        "payments": admin_list_payments(limit=50, user_id=user_id),
        "activity": admin_activity(limit=100, user_id=user_id),
    }


class CreditChange(BaseModel):
    delta: int = Field(..., ge=-100_000, le=100_000)
    reason: str = Field(..., min_length=3, max_length=200)


@router.post("/users/{user_id}/credits")
async def change_credits(user_id: str, payload: CreditChange, request: Request) -> dict:
    admin = _require_admin(request)
    if payload.delta == 0:
        raise HTTPException(status_code=400, detail="Enter a number of credits to add or remove.")
    before = get_user_by_id(user_id)
    if not before:
        raise HTTPException(status_code=404, detail="Account not found")
    after = adjust_user_credits(user_id, payload.delta)
    log_activity(
        "admin_credits_changed",
        user_id=user_id,
        actor_id=admin["id"],
        detail={
            "delta": payload.delta,
            "reason": payload.reason,
            "before": int(before["credits_total"]),
            "after": int(after["credits_total"]) if after else None,
        },
    )
    return {"user": _public_account(after)}  # type: ignore[arg-type]


class StatusChange(BaseModel):
    status: Literal["active", "suspended"]
    reason: str = Field("", max_length=200)


@router.post("/users/{user_id}/status")
async def change_status(user_id: str, payload: StatusChange, request: Request) -> dict:
    admin = _require_admin(request)
    target = get_user_by_id(user_id)
    if not target:
        raise HTTPException(status_code=404, detail="Account not found")
    if target["id"] == admin["id"]:
        raise HTTPException(status_code=400, detail="You cannot suspend your own admin account.")
    if payload.status == "suspended" and len(payload.reason.strip()) < 3:
        raise HTTPException(status_code=400, detail="Give a reason for the suspension.")
    after = set_user_status(user_id, payload.status, payload.reason.strip())
    log_activity(
        "admin_account_suspended" if payload.status == "suspended" else "admin_account_reactivated",
        user_id=user_id,
        actor_id=admin["id"],
        detail={"reason": payload.reason.strip()} if payload.reason.strip() else None,
    )
    return {"user": _public_account(after)}  # type: ignore[arg-type]


@router.post("/users/{user_id}/reset-code")
async def create_reset_code(user_id: str, request: Request) -> dict:
    """For a customer who lost both password and recovery key. Only give it to
    them after checking it is really them (they write from the account's email).
    8 digits, valid 24 hours, one use, 5 tries; the customer enters it on
    /forgot-password together with a new password."""
    import secrets

    admin = _require_admin(request)
    user = get_user_by_id(user_id)
    if not user:
        raise HTTPException(status_code=404, detail="Account not found")
    code = f"{secrets.randbelow(100_000_000):08d}"
    store_email_code(user["email"], "reset", code, ttl_seconds=24 * 3600)
    log_activity("admin_reset_code_created", user_id=user_id, actor_id=admin["id"])
    return {"code": code, "email": user["email"], "expires_in_hours": 24}


@router.get("/runs")
async def runs(
    request: Request,
    status: str = Query("", pattern="^(|queued|running|completed|failed)$"),
    limit: int = Query(100, ge=1, le=500),
) -> dict:
    _require_admin(request)
    return {"runs": admin_list_runs(limit=limit, status=status)}


@router.get("/runs/{run_id}")
async def run_detail(run_id: str, request: Request) -> dict:
    admin = _require_admin(request)
    run = get_run(run_id)
    if not run:
        raise HTTPException(status_code=404, detail="Search not found")
    # Opening a customer's results is logged, so customers' data is never browsed silently.
    log_activity("admin_viewed_search", user_id=run.get("user_id") or None, actor_id=admin["id"], detail={"run_id": run_id})
    return {"run": run}


@router.post("/runs/{run_id}/retry")
async def retry_run(run_id: str, request: Request) -> dict:
    admin = _require_admin(request)
    run = get_run(run_id)
    if not run:
        raise HTTPException(status_code=404, detail="Search not found")
    if run["status"] != "failed":
        raise HTTPException(status_code=400, detail="Only failed searches can be retried.")
    requeue_run(run_id)
    log_activity("admin_search_retried", user_id=run.get("user_id") or None, actor_id=admin["id"], detail={"run_id": run_id})
    return {"status": "queued"}


@router.get("/payments")
async def payments(request: Request, limit: int = Query(100, ge=1, le=500)) -> dict:
    _require_admin(request)
    return {"payments": admin_list_payments(limit=limit)}


@router.get("/activity")
async def activity(
    request: Request,
    event_type: str = Query("", max_length=48, pattern="^[a-z_]*$"),
    limit: int = Query(100, ge=1, le=500),
) -> dict:
    _require_admin(request)
    return {"events": admin_activity(limit=limit, event_type=event_type)}

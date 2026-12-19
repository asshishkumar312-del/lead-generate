from __future__ import annotations

from datetime import date
from typing import Literal, Optional
from pydantic import BaseModel, Field, field_validator


FreshnessMode = Literal["fast_directory", "balanced_crawl", "deep_crawl"]
LeadStatus = Literal["new", "qualified", "contacted", "replied", "proposal", "won", "archived"]
OutreachChannel = Literal["whatsapp", "email"]
PlanId = Literal["free_trial", "starter", "growth", "agency_scale"]


class RegisterRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=80)
    company: str = Field(default="Independent", min_length=1, max_length=100)
    email: str = Field(..., min_length=5, max_length=140)
    password: str = Field(..., min_length=8, max_length=120)
    website: str = Field(default="", max_length=200)  # hidden trap for sign-up robots

    @field_validator("name", "company", mode="before")
    @classmethod
    def clean_text(cls, v: Optional[str]) -> str:
        return (v or "").strip()

    @field_validator("email", mode="before")
    @classmethod
    def clean_email(cls, v: str) -> str:
        val = (v or "").strip().lower()
        if "@" not in val or "." not in val.split("@")[-1]:
            raise ValueError("Please enter a valid email address.")
        return val


class LoginRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=140)
    password: str = Field(..., min_length=1, max_length=120)

    @field_validator("email", mode="before")
    @classmethod
    def clean_email(cls, v: str) -> str:
        return (v or "").strip().lower()


class GoogleSignInRequest(BaseModel):
    code: str = Field(..., min_length=10, max_length=1024)
    verifier: str = Field(..., min_length=43, max_length=128, pattern=r"^[A-Za-z0-9_.~-]+$")
    nonce: str = Field(..., min_length=20, max_length=128)
    confirm: bool = False  # confirming the email of the account already signed in


class SelectPlanRequest(BaseModel):
    plan: PlanId
    billing_cycle: Literal["monthly", "annual"] = "annual"


class GrantCreditsRequest(BaseModel):
    credits: int = Field(default=100, ge=10, le=15000)
    reason: str = Field(default="Manual beta credit grant", max_length=120)


class GeocodePreviewRequest(BaseModel):
    country: str = Field(..., min_length=2, max_length=80)
    city: str = Field(..., min_length=2, max_length=100)
    area: Optional[str] = Field(default="", max_length=120)
    region: Optional[str] = Field(default="", max_length=100)  # state: tells two Springfields apart

    @field_validator("country", "city", mode="before")
    @classmethod
    def strip_required(cls, v: str) -> str:
        return (v or "").strip()

    @field_validator("area", "region", mode="before")
    @classmethod
    def strip_optional(cls, v: Optional[str]) -> str:
        return (v or "").strip()


class PlaceSuggestRequest(BaseModel):
    kind: Literal["city", "area"] = "city"
    query: str = Field(default="", max_length=80)
    country: str = Field(default="", max_length=80)
    city: str = Field(default="", max_length=100)
    region: str = Field(default="", max_length=100)
    session: str = Field(default="", max_length=36, pattern=r"^[A-Za-z0-9-]*$")


class NearbyCityRequest(BaseModel):
    lat: float = Field(..., ge=-90, le=90)
    lon: float = Field(..., ge=-180, le=180)


class GeocodePreviewResponse(BaseModel):
    valid: bool
    display_name: str
    lat: float
    lon: float
    country_code: str
    dial_code: str
    bbox: list[float]
    message: str


# Shown in drafts when the user has not said who they are: easy to spot and fill in.
NO_NAME = "[Your name]"
NO_COMPANY = "[Your business]"


class CreateRunRequest(BaseModel):
    category: str = Field(..., min_length=2, max_length=80)
    custom_keyword: Optional[str] = Field(default="", max_length=80)
    country: str = Field(..., min_length=2, max_length=80)
    city: str = Field(..., min_length=2, max_length=100)
    area: Optional[str] = Field(default="", max_length=120)
    region: Optional[str] = Field(default="", max_length=100)
    radius_km: int = Field(default=6, ge=1, le=30)
    target_count: int = Field(default=25, ge=5, le=80)
    freshness_mode: FreshnessMode = "balanced_crawl"
    require_phone_or_email: bool = False
    only_missing_website: bool = False
    require_email: bool = False
    require_whatsapp: bool = False
    skip_chains: bool = False
    exclude_words: Optional[str] = Field(default="", max_length=200)  # comma separated
    deduplicate_across_runs: bool = False
    pitch_goal: str = Field(..., min_length=3, max_length=240)
    sender_name: str = Field(default=NO_NAME, min_length=1, max_length=80)
    sender_company: str = Field(default=NO_COMPANY, min_length=1, max_length=100)

    @field_validator("category", "country", "city", "pitch_goal", "sender_name", "sender_company", mode="before")
    @classmethod
    def clean_str(cls, v: str) -> str:
        return (v or "").strip()

    @field_validator("custom_keyword", "area", "region", "exclude_words", mode="before")
    @classmethod
    def clean_opt(cls, v: Optional[str]) -> str:
        return (v or "").strip()


class LeadUpdateRequest(BaseModel):
    status: Optional[LeadStatus] = None
    contact_name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    notes: Optional[str] = None
    personalized_email_subject: Optional[str] = None
    personalized_email_body: Optional[str] = None
    personalized_whatsapp: Optional[str] = None
    # "2026-12-24", or "" to remove the reminder.
    follow_up_on: Optional[str] = None

    @field_validator("follow_up_on")
    @classmethod
    def real_date(cls, v: Optional[str]) -> Optional[str]:
        if v:
            try:
                day = date.fromisoformat(v)
            except ValueError as exc:
                raise ValueError("Please choose a valid date.") from exc
            if not 2020 <= day.year <= 2100:
                raise ValueError("Please choose a valid date.")
        return v


class OutreachLogRequest(BaseModel):
    channel: OutreachChannel
    recipient: str = Field(..., min_length=1, max_length=200)
    subject: Optional[str] = None
    message: str = Field(..., min_length=1, max_length=4000)


class BulkStatusRequest(BaseModel):
    lead_ids: list[str] = Field(..., min_length=1, max_length=200)
    status: LeadStatus


class LeadRecord(BaseModel):
    id: str
    run_id: str
    business_name: str
    category: str
    sub_category: str = ""
    contact_name: str = ""
    phone: str = ""
    whatsapp_number: str = ""
    email: str = ""
    website: str = ""
    address: str = ""
    area: str = ""
    city: str = ""
    country: str = ""
    lat: Optional[float] = None
    lon: Optional[float] = None
    opening_hours: str = ""
    instagram: str = ""
    linkedin: str = ""
    facebook: str = ""
    lead_score: int = 50
    signals: list[str] = Field(default_factory=list)
    approach_strategy: str = ""
    recommended_channel: OutreachChannel = "email"
    personalized_email_subject: str = ""
    personalized_email_body: str = ""
    personalized_whatsapp: str = ""
    status: LeadStatus = "new"
    notes: str = ""
    source: str = "OpenStreetMap + Public Web"
    crawled_at: str = ""
    locked: bool = False
    has_email: bool = False
    has_phone: bool = False
    has_whatsapp: bool = False
    last_contacted_at: Optional[str] = None


class CreateOrderRequest(BaseModel):
    pack_id: Literal["starter", "growth", "agency"]
    currency: Literal["INR", "USD"] = "USD"


class VerifyPaymentRequest(BaseModel):
    razorpay_order_id: str = Field(..., pattern=r"^[A-Za-z0-9_]{1,64}$")
    razorpay_payment_id: str = Field(..., pattern=r"^[A-Za-z0-9_]{1,64}$")
    razorpay_signature: str = Field(..., pattern=r"^[a-f0-9]{64}$")


class FailedPaymentRequest(BaseModel):
    razorpay_order_id: str = Field(..., pattern=r"^[A-Za-z0-9_]{1,64}$")


class EmailCodeRequest(BaseModel):
    email: str = Field(default="", max_length=140)
    purpose: Literal["login", "reset", "verify"]

    @field_validator("email", mode="before")
    @classmethod
    def clean_email(cls, v: str) -> str:
        return (v or "").strip().lower()


class CodeLoginRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=140)
    code: str = Field(..., min_length=6, max_length=12)

    @field_validator("email", mode="before")
    @classmethod
    def clean_email(cls, v: str) -> str:
        return (v or "").strip().lower()

    @field_validator("code", mode="before")
    @classmethod
    def clean_code(cls, v: str) -> str:
        return "".join((v or "").split())


class PasswordResetRequest(CodeLoginRequest):
    password: str = Field(..., min_length=8, max_length=120)


class VerifyEmailRequest(BaseModel):
    code: str = Field(..., min_length=6, max_length=12)

    @field_validator("code", mode="before")
    @classmethod
    def clean_code(cls, v: str) -> str:
        return "".join((v or "").split())


class RecoveryResetRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=140)
    recovery_key: str = Field(..., min_length=16, max_length=40)
    password: str = Field(..., min_length=8, max_length=120)

    @field_validator("email", mode="before")
    @classmethod
    def clean_email(cls, v: str) -> str:
        return (v or "").strip().lower()


class NewRecoveryKeyRequest(BaseModel):
    password: str = Field(..., min_length=1, max_length=120)


WatchFrequency = Literal["daily", "every_3_days", "weekly"]


class CreateWatchRequest(BaseModel):
    run_id: str = Field(..., min_length=8, max_length=40)
    name: Optional[str] = Field(default="", max_length=160)
    frequency: WatchFrequency = "weekly"
    max_new_per_run: int = Field(default=10, ge=1, le=100)


class UpdateWatchRequest(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=160)
    frequency: Optional[WatchFrequency] = None
    max_new_per_run: Optional[int] = Field(default=None, ge=1, le=100)
    status: Optional[Literal["active", "paused"]] = None

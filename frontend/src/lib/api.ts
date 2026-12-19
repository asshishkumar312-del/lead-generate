import type {
  BillingInfo,
  CreditPack,
  Currency,
  PaymentRecord,
  CategoryOption,
  CrawlRunDetail,
  CrawlRunSummary,
  CreateRunPayload,
  GeocodePreviewResponse,
  LeadRecord,
  LeadStatus,
  OutreachChannel,
  PlanId,
  UserAccount,
  AdminAccount,
  AdminEvent,
  AdminOverview,
  AdminPayment,
  AdminRun,
  AdminUserRow,
  LeadWatch,
  WatchFrequency,
  WatchList,
  Pipeline,
  ProposalDraft,
} from "./types";

const TOKEN_KEY = "vantage_auth_token";
const USER_KEY = "vantage_auth_user";

export function getAuthToken(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(TOKEN_KEY) || "";
  } catch {
    return "";
  }
}

export function getCachedUser(): UserAccount | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as UserAccount) : null;
  } catch {
    return null;
  }
}

export function setAuthSession(token: string, user: UserAccount): void {
  if (typeof window === "undefined") return;
  try {
    if (token) window.localStorage.setItem(TOKEN_KEY, token);
    window.localStorage.setItem(USER_KEY, JSON.stringify(user));
    window.localStorage.setItem("vantage_plan", `${user.plan_label} Plan`);
    window.dispatchEvent(new CustomEvent("vantage_auth_changed", { detail: user }));
  } catch {
    // ignore
  }
}

export function updateCachedUser(user: UserAccount): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(USER_KEY, JSON.stringify(user));
    window.localStorage.setItem("vantage_plan", `${user.plan_label} Plan`);
    window.dispatchEvent(new CustomEvent("vantage_auth_changed", { detail: user }));
  } catch {
    // ignore
  }
}

export function clearAuthSession(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(TOKEN_KEY);
    window.localStorage.removeItem(USER_KEY);
    window.dispatchEvent(new CustomEvent("vantage_auth_changed", { detail: null }));
  } catch {
    // ignore
  }
}

export function getApiBase(): string {
  const envBase = process.env.NEXT_PUBLIC_API_BASE?.replace(/\/$/, "");
  if (envBase) return envBase;
  if (typeof window !== "undefined") {
    const host = window.location.hostname;
    if (host !== "localhost" && host !== "127.0.0.1") {
      return "";
    }
  }
  return "http://127.0.0.1:8000";
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getAuthToken();
  const res = await fetch(`${getApiBase()}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers || {}),
    },
    cache: "no-store",
  });

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (body?.detail) {
        detail = typeof body.detail === "string" ? body.detail : JSON.stringify(body.detail);
      }
    } catch {
      // ignore json parse failure
    }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

export async function registerUser(payload: {
  name: string;
  company: string;
  email: string;
  password: string;
  website?: string; // the hidden trap field
}): Promise<{ token: string; user: UserAccount; recovery_key?: string }> {
  const res = await apiFetch<{ token: string; user: UserAccount; recovery_key?: string }>("/api/auth/register", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  setAuthSession(res.token, res.user);
  return res;
}

export async function loginUser(payload: {
  email: string;
  password: string;
}): Promise<{ token: string; user: UserAccount }> {
  const res = await apiFetch<{ token: string; user: UserAccount }>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  setAuthSession(res.token, res.user);
  return res;
}

export async function fetchCurrentUser(): Promise<UserAccount | null> {
  const token = getAuthToken();
  if (!token) return null;
  try {
    const res = await apiFetch<{ user: UserAccount }>("/api/auth/me");
    updateCachedUser(res.user);
    return res.user;
  } catch {
    return null;
  }
}

export async function selectUserPlan(
  plan: PlanId,
  billing_cycle: "monthly" | "annual" = "annual"
): Promise<{ user: UserAccount; message: string }> {
  const res = await apiFetch<{ user: UserAccount; message: string }>("/api/billing/select-plan", {
    method: "POST",
    body: JSON.stringify({ plan, billing_cycle }),
  });
  updateCachedUser(res.user);
  return res;
}

export async function grantBetaCredits(
  credits = 100,
  reason = "Beta testing credit boost"
): Promise<{ user: UserAccount; message: string }> {
  const res = await apiFetch<{ user: UserAccount; message: string }>("/api/billing/grant-credits", {
    method: "POST",
    body: JSON.stringify({ credits, reason }),
  });
  updateCachedUser(res.user);
  return res;
}

export async function fetchHealth(): Promise<{ status: string }> {
  return apiFetch<{ status: string }>("/api/health");
}

export async function fetchUsageStats(): Promise<{
  total_leads: number;
  total_runs: number;
  total_outreach: number;
}> {
  return apiFetch<{
    total_leads: number;
    total_runs: number;
    total_outreach: number;
  }>("/api/usage");
}

export async function fetchCategories(): Promise<{ categories: CategoryOption[]; trades: string[] }> {
  const data = await apiFetch<{ categories: CategoryOption[]; trades?: string[] }>("/api/categories");
  return { categories: data.categories, trades: data.trades ?? [] };
}

interface PlaceSuggestion {
  name: string;
  detail: string;
  region: string;
  country: string;
}

export async function suggestPlaces(payload: {
  kind: "city" | "area";
  query: string;
  country: string;
  city?: string;
  region?: string;
  session?: string;
}): Promise<{ suggestions: PlaceSuggestion[]; source: string }> {
  return apiFetch("/api/places/suggest", { method: "POST", body: JSON.stringify(payload) });
}

export async function nearbyCity(lat: number, lon: number): Promise<PlaceSuggestion | null> {
  const data = await apiFetch<{ city: PlaceSuggestion | null }>("/api/places/nearby", {
    method: "POST",
    body: JSON.stringify({ lat, lon }),
  });
  return data.city;
}

export async function previewGeocode(payload: {
  country: string;
  city: string;
  area: string;
  region?: string;
}): Promise<GeocodePreviewResponse> {
  return apiFetch<GeocodePreviewResponse>("/api/geocode-preview", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function createCrawlRun(
  payload: CreateRunPayload
): Promise<{ run_id: string; status: string }> {
  return apiFetch<{ run_id: string; status: string }>("/api/runs", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function fetchRuns(): Promise<CrawlRunSummary[]> {
  const data = await apiFetch<{ runs: CrawlRunSummary[] }>("/api/runs");
  return data.runs;
}

export async function fetchRunDetail(runId: string): Promise<CrawlRunDetail> {
  return apiFetch<CrawlRunDetail>(`/api/runs/${encodeURIComponent(runId)}`);
}

export async function fetchLeadDetail(leadId: string): Promise<LeadRecord> {
  return apiFetch<LeadRecord>(`/api/leads/${encodeURIComponent(leadId)}`);
}

export async function patchLead(
  leadId: string,
  updates: Partial<{
    status: LeadStatus;
    contact_name: string;
    email: string;
    phone: string;
    notes: string;
    personalized_email_subject: string;
    personalized_email_body: string;
    personalized_whatsapp: string;
    /** "2026-12-24", or "" to remove the reminder. */
    follow_up_on: string;
  }>
): Promise<LeadRecord> {
  return apiFetch<LeadRecord>(`/api/leads/${encodeURIComponent(leadId)}`, {
    method: "PATCH",
    body: JSON.stringify(updates),
  });
}

export async function fetchPipeline(): Promise<Pipeline> {
  return apiFetch<Pipeline>("/api/pipeline");
}

export async function fetchProposal(leadId: string): Promise<ProposalDraft> {
  return apiFetch<ProposalDraft>(`/api/leads/${encodeURIComponent(leadId)}/proposal`);
}

export async function logLeadOutreach(
  leadId: string,
  payload: {
    channel: OutreachChannel;
    recipient: string;
    subject?: string;
    message: string;
  }
): Promise<LeadRecord> {
  return apiFetch<LeadRecord>(`/api/leads/${encodeURIComponent(leadId)}/outreach`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function regenerateLeadDrafts(
  leadId: string,
  tone: "consultative" | "casual" | "ultra_short"
): Promise<LeadRecord> {
  return apiFetch<LeadRecord>(
    `/api/leads/${encodeURIComponent(leadId)}/regenerate?tone=${encodeURIComponent(tone)}`,
    { method: "POST" }
  );
}

export async function enrichSingleLead(leadId: string): Promise<LeadRecord> {
  return apiFetch<LeadRecord>(
    `/api/leads/${encodeURIComponent(leadId)}/enrich`,
    { method: "POST" }
  );
}

export interface FollowUpStep {
  step: string;
  goal: string;
  email_subject: string;
  email_body: string;
  whatsapp: string;
}

export async function fetchLeadSequence(
  leadId: string
): Promise<{ lead_id: string; sequence: FollowUpStep[] }> {
  return apiFetch<{ lead_id: string; sequence: FollowUpStep[] }>(
    `/api/leads/${encodeURIComponent(leadId)}/sequence`
  );
}

export async function bulkUpdateLeadStatus(
  leadIds: string[],
  status: LeadStatus
): Promise<{ updated: number }> {
  return apiFetch<{ updated: number }>("/api/leads/bulk-status", {
    method: "POST",
    body: JSON.stringify({ lead_ids: leadIds, status }),
  });
}

export function getSampleExportUrl(format: "csv" | "xlsx" = "xlsx"): string {
  return `${getApiBase()}/api/sample-export?format=${format}`;
}

export function getExportUrl(
  runId: string,
  format: "csv" | "xlsx",
  selectedIds?: string[]
): string {
  const qs = new URLSearchParams({ format });
  if (selectedIds && selectedIds.length > 0) {
    qs.set("ids", selectedIds.join(","));
  }
  const token = getAuthToken();
  if (token) {
    qs.set("token", token);
  }
  return `${getApiBase()}/api/runs/${encodeURIComponent(runId)}/export?${qs.toString()}`;
}


// ---------------------------------------------------------------- billing

export async function fetchBillingInfo(): Promise<BillingInfo> {
  return apiFetch<BillingInfo>("/api/billing/packs");
}

export interface CheckoutOrder {
  key_id: string;
  order_id: string;
  amount: number;
  currency: Currency;
  name: string;
  description: string;
  prefill: { name: string; email: string };
}

export async function createPaymentOrder(packId: CreditPack["id"], currency: Currency): Promise<CheckoutOrder> {
  return apiFetch<CheckoutOrder>("/api/billing/orders", {
    method: "POST",
    body: JSON.stringify({ pack_id: packId, currency }),
  });
}

export async function verifyPayment(payload: {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}): Promise<{ user: UserAccount; credits_added: number; message: string }> {
  const res = await apiFetch<{ user: UserAccount; credits_added: number; message: string }>("/api/billing/verify", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  updateCachedUser(res.user);
  return res;
}

export async function reportPaymentFailed(orderId: string): Promise<void> {
  await apiFetch("/api/billing/failed", {
    method: "POST",
    body: JSON.stringify({ razorpay_order_id: orderId }),
  }).catch(() => undefined);
}

export async function fetchPaymentHistory(): Promise<PaymentRecord[]> {
  const data = await apiFetch<{ payments: PaymentRecord[] }>("/api/billing/history");
  return data.payments;
}

// ---------------------------------------------------------------- super admin

export const adminApi = {
  overview: () => apiFetch<AdminOverview>("/api/admin/overview"),
  users: (q = "", offset = 0) =>
    apiFetch<{ users: AdminUserRow[]; total: number }>(
      `/api/admin/users?q=${encodeURIComponent(q)}&offset=${offset}&limit=50`,
    ),
  user: (id: string) =>
    apiFetch<{ user: AdminAccount; runs: AdminRun[]; payments: AdminPayment[]; activity: AdminEvent[] }>(
      `/api/admin/users/${encodeURIComponent(id)}`,
    ),
  changeCredits: (id: string, delta: number, reason: string) =>
    apiFetch<{ user: AdminAccount }>(`/api/admin/users/${encodeURIComponent(id)}/credits`, {
      method: "POST",
      body: JSON.stringify({ delta, reason }),
    }),
  changeStatus: (id: string, status: "active" | "suspended", reason: string) =>
    apiFetch<{ user: AdminAccount }>(`/api/admin/users/${encodeURIComponent(id)}/status`, {
      method: "POST",
      body: JSON.stringify({ status, reason }),
    }),
  runs: (status = "") => apiFetch<{ runs: AdminRun[] }>(`/api/admin/runs?status=${status}&limit=200`),
  retryRun: (id: string) =>
    apiFetch<{ status: string }>(`/api/admin/runs/${encodeURIComponent(id)}/retry`, { method: "POST" }),
  payments: () => apiFetch<{ payments: AdminPayment[] }>("/api/admin/payments?limit=200"),
  resetCode: (id: string) =>
    apiFetch<{ code: string; email: string; expires_in_hours: number }>(
      `/api/admin/users/${encodeURIComponent(id)}/reset-code`,
      { method: "POST" },
    ),
  activity: (eventType = "") =>
    apiFetch<{ events: AdminEvent[] }>(`/api/admin/activity?event_type=${eventType}&limit=300`),
};

// ---------------------------------------------------------------- emailed codes

export type CodePurpose = "login" | "reset" | "verify";

export async function requestEmailCode(purpose: CodePurpose, email = ""): Promise<string> {
  const res = await apiFetch<{ status: string; message: string }>("/api/auth/code/request", {
    method: "POST",
    body: JSON.stringify({ email, purpose }),
  });
  return res.message;
}

export async function loginWithCode(email: string, code: string): Promise<UserAccount> {
  const res = await apiFetch<{ token: string; user: UserAccount }>("/api/auth/code/login", {
    method: "POST",
    body: JSON.stringify({ email, code }),
  });
  setAuthSession(res.token, res.user);
  return res.user;
}

export async function resetPassword(email: string, code: string, password: string): Promise<UserAccount> {
  const res = await apiFetch<{ token: string; user: UserAccount }>("/api/auth/password/reset", {
    method: "POST",
    body: JSON.stringify({ email, code, password }),
  });
  setAuthSession(res.token, res.user);
  return res.user;
}

export async function verifyEmail(code: string): Promise<UserAccount> {
  const res = await apiFetch<{ user: UserAccount }>("/api/auth/verify-email", {
    method: "POST",
    body: JSON.stringify({ code }),
  });
  updateCachedUser(res.user);
  return res.user;
}

// ---------------------------------------------------------------- recovery without email

export interface AuthOptions {
  email_codes: boolean;
  /** Empty when Google sign-in is switched off. */
  google_client_id?: string;
  google_redirect_uri?: string;
}

export async function fetchAuthOptions(): Promise<AuthOptions> {
  try {
    return await apiFetch<AuthOptions>("/api/auth/options");
  } catch {
    return { email_codes: false };
  }
}

export async function signInWithGoogle(payload: {
  code: string;
  verifier: string;
  nonce: string;
  confirm: boolean;
}): Promise<{ user: UserAccount; created: boolean; password_removed: boolean }> {
  const res = await apiFetch<{ token: string; user: UserAccount; created: boolean; password_removed: boolean }>(
    "/api/auth/google",
    { method: "POST", body: JSON.stringify(payload) },
  );
  setAuthSession(res.token, res.user);
  return res;
}

export async function recoverWithKey(
  email: string,
  recoveryKey: string,
  password: string,
): Promise<{ user: UserAccount; recovery_key: string }> {
  const res = await apiFetch<{ token: string; user: UserAccount; recovery_key: string }>("/api/auth/password/recover", {
    method: "POST",
    body: JSON.stringify({ email, recovery_key: recoveryKey, password }),
  });
  setAuthSession(res.token, res.user);
  return res;
}

export async function regenerateRecoveryKey(password: string): Promise<{ user: UserAccount; recovery_key: string }> {
  const res = await apiFetch<{ user: UserAccount; recovery_key: string }>("/api/auth/recovery-key", {
    method: "POST",
    body: JSON.stringify({ password }),
  });
  updateCachedUser(res.user);
  return res;
}

// ---------------------------------------------------------------- Lead Watch

export const watchApi = {
  list: () => apiFetch<WatchList>("/api/watches"),
  get: (id: string) =>
    apiFetch<{ watch: LeadWatch; runs: CrawlRunSummary[] }>(`/api/watches/${encodeURIComponent(id)}`),
  create: (payload: { run_id: string; frequency: WatchFrequency; max_new_per_run: number; name?: string }) =>
    apiFetch<{ watch: LeadWatch }>("/api/watches", { method: "POST", body: JSON.stringify(payload) }),
  update: (
    id: string,
    payload: Partial<Pick<LeadWatch, "name" | "frequency" | "max_new_per_run" | "status">>,
  ) =>
    apiFetch<{ watch: LeadWatch }>(`/api/watches/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  remove: (id: string) =>
    apiFetch<{ status: string }>(`/api/watches/${encodeURIComponent(id)}`, { method: "DELETE" }),
  checkNow: (id: string) =>
    apiFetch<{ run_id: string; watch: LeadWatch }>(`/api/watches/${encodeURIComponent(id)}/check`, {
      method: "POST",
    }),
  markSeen: (id: string) =>
    apiFetch<{ status: string }>(`/api/watches/${encodeURIComponent(id)}/seen`, { method: "POST" }),
};

export const WATCH_FREQUENCY_LABELS: Record<WatchFrequency, string> = {
  daily: "Every day",
  every_3_days: "Every 3 days",
  weekly: "Every week",
};

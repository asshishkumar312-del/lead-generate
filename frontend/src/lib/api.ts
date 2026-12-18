import type {
  CategoryOption,
  CrawlRunDetail,
  CrawlRunSummary,
  CreateRunPayload,
  GeocodePreviewResponse,
  LeadRecord,
  LeadStatus,
  OutreachChannel,
} from "./types";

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
  const res = await fetch(`${getApiBase()}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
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

export async function fetchCategories(): Promise<CategoryOption[]> {
  const data = await apiFetch<{ categories: CategoryOption[] }>("/api/categories");
  return data.categories;
}

export async function previewGeocode(payload: {
  country: string;
  city: string;
  area: string;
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
  }>
): Promise<LeadRecord> {
  return apiFetch<LeadRecord>(`/api/leads/${encodeURIComponent(leadId)}`, {
    method: "PATCH",
    body: JSON.stringify(updates),
  });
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

export function getSampleExportUrl(): string {
  return `${getApiBase()}/api/sample-export`;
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
  return `${getApiBase()}/api/runs/${encodeURIComponent(runId)}/export?${qs.toString()}`;
}

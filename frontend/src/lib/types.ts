export type FreshnessMode = "fast_directory" | "balanced_crawl" | "deep_crawl";
export type LeadStatus = "new" | "qualified" | "contacted" | "replied" | "archived";
export type OutreachChannel = "whatsapp" | "email";
export type PlanId = "free_trial" | "starter" | "growth" | "agency_scale";

export interface UserAccount {
  id: string;
  name: string;
  company: string;
  email: string;
  plan: PlanId;
  plan_label: string;
  credits_total: number;
  credits_used: number;
  credits_remaining: number;
  unlocked_per_run: number;
  can_export_xlsx: boolean;
  can_deep_scan: boolean;
  billing_status: string;
  created_at: string;
}

export interface CategoryOption {
  id: string;
  label: string;
  description: string;
  default_pitch: string;
}

export interface GeocodePreviewResponse {
  valid: boolean;
  display_name: string;
  lat: number;
  lon: number;
  country_code: string;
  dial_code: string;
  bbox: number[];
  message: string;
}

export interface CreateRunPayload {
  category: string;
  custom_keyword: string;
  country: string;
  city: string;
  area: string;
  radius_km: number;
  target_count: number;
  freshness_mode: FreshnessMode;
  require_phone_or_email: boolean;
  only_missing_website: boolean;
  deduplicate_across_runs?: boolean;
  pitch_goal: string;
  sender_name: string;
  sender_company: string;
}

export interface RunLogEntry {
  ts: string;
  message: string;
}

export interface OutreachEvent {
  id: number;
  lead_id: string;
  channel: OutreachChannel;
  recipient: string;
  subject: string;
  message: string;
  created_at: string;
}

export interface LeadRecord {
  id: string;
  run_id: string;
  business_name: string;
  category: string;
  sub_category: string;
  contact_name: string;
  phone: string;
  whatsapp_number: string;
  email: string;
  website: string;
  address: string;
  area: string;
  city: string;
  country: string;
  lat: number | null;
  lon: number | null;
  opening_hours: string;
  instagram: string;
  linkedin: string;
  facebook: string;
  lead_score: number;
  signals: string[];
  approach_strategy: string;
  recommended_channel: OutreachChannel;
  personalized_email_subject: string;
  personalized_email_body: string;
  personalized_whatsapp: string;
  status: LeadStatus;
  notes: string;
  source: string;
  crawled_at: string;
  last_contacted_at: string | null;
  locked?: boolean;
  has_email?: boolean;
  has_phone?: boolean;
  has_whatsapp?: boolean;
  outreach_events?: OutreachEvent[];
  run_context?: {
    id: string;
    category: string;
    city: string;
    country: string;
    pitch_goal: string;
    sender_name: string;
    sender_company: string;
  };
}

export interface CrawlRunSummary {
  id: string;
  category: string;
  custom_keyword: string;
  country: string;
  city: string;
  area: string;
  radius_km: number;
  target_count: number;
  freshness_mode: FreshnessMode;
  require_phone_or_email: boolean;
  only_missing_website: boolean;
  deduplicate_across_runs?: boolean;
  pitch_goal: string;
  sender_name: string;
  sender_company: string;
  resolved_location: string;
  status: "queued" | "running" | "completed" | "failed";
  progress_pct: number;
  current_stage: string;
  logs: RunLogEntry[];
  error_message: string;
  created_at: string;
  completed_at: string | null;
  lead_count: number;
}

export interface CrawlRunDetail extends CrawlRunSummary {
  leads: LeadRecord[];
  unlocked_count?: number;
  locked_count?: number;
  viewer_plan?: string;
  viewer_plan_label?: string;
  viewer_credits_remaining?: number;
  viewer_can_export_xlsx?: boolean;
  viewer_can_deep_scan?: boolean;
}

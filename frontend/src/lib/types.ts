export type FreshnessMode = "fast_directory" | "balanced_crawl" | "deep_crawl";
export type LeadStatus = "new" | "qualified" | "contacted" | "replied" | "archived";
export type OutreachChannel = "whatsapp" | "email";
export type PlanId = "free_trial" | "credits" | "starter" | "growth" | "agency_scale";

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
  is_admin?: boolean;
  email_verified?: boolean;
  has_recovery_key?: boolean;
  /** False for accounts that only sign in with Google. */
  has_password?: boolean;
  /** New businesses found by Lead Watch since the user last looked. */
  watch_new?: number;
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
  region?: string;
  radius_km: number;
  target_count: number;
  freshness_mode: FreshnessMode;
  require_phone_or_email: boolean;
  only_missing_website: boolean;
  require_email?: boolean;
  require_whatsapp?: boolean;
  skip_chains?: boolean;
  exclude_words?: string;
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
  /** Set when Lead Watch started this search. */
  watch_id?: string | null;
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

export type Currency = "INR" | "USD";

export interface CreditPack {
  id: "starter" | "growth" | "agency";
  label: string;
  credits: number;
  blurb: string;
  popular: boolean;
  /** Major units, e.g. 199 (rupees) or 5 (dollars). */
  prices: Record<Currency, number>;
}

export interface BillingInfo {
  packs: CreditPack[];
  currencies: Currency[];
  checkout_enabled: boolean;
  test_mode: boolean;
  free_signup_credits: number;
  free_unlocked_per_search: number;
  guest_max_leads: number;
}

export interface PaymentRecord {
  id: string;
  pack_id: string;
  credits: number;
  amount: number;
  currency: Currency;
  status: "paid" | "failed";
  razorpay_payment_id: string | null;
  created_at: string;
  paid_at: string | null;
}

// ---------------------------------------------------------------- super admin

export interface AdminOverview {
  users: { total: number; new_24h: number; new_7d: number; active_7d: number; paying: number; suspended: number };
  searches: {
    last_24h: number;
    last_7d: number;
    guest_7d: number;
    failed_7d: number;
    queued_now: number;
    running_now: number;
    avg_seconds_7d: number;
    leads_found_7d: number;
  };
  revenue: {
    last_30d: Record<string, number>;
    all_time: Record<string, number>;
    orders_paid_30d: number;
    test_orders_paid: number;
  };
  credits: { granted: number; used: number };
}

export interface AdminUserRow {
  id: string;
  name: string;
  company: string;
  email: string;
  plan: string;
  role: string;
  status: string;
  credits_total: number;
  credits_used: number;
  billing_status: string;
  created_at: string | null;
  last_seen_at: string | null;
  searches: number;
  last_search_at: string | null;
  paid_orders: number;
}

export interface AdminAccount {
  id: string;
  name: string;
  company: string;
  email: string;
  plan: string;
  role: string;
  status: string;
  suspended_reason: string | null;
  credits_total: number;
  credits_used: number;
  credits_remaining: number;
  billing_status: string;
  created_at: string | null;
  last_login_at: string | null;
  last_seen_at: string | null;
}

export interface AdminRun {
  id: string;
  category: string;
  custom_keyword: string;
  city: string;
  area: string;
  country: string;
  target_count: number;
  freshness_mode: string;
  status: string;
  error_message: string | null;
  credits_charged: number;
  attempts: number;
  created_at: string | null;
  started_at: string | null;
  completed_at: string | null;
  user_id: string | null;
  user_email: string | null;
  lead_count: number;
}

export interface AdminPayment {
  id: string;
  pack_id: string;
  credits: number;
  amount: number;
  currency: string;
  status: string;
  is_test: boolean;
  razorpay_order_id: string;
  razorpay_payment_id: string | null;
  created_at: string | null;
  paid_at: string | null;
  user_id: string;
  user_email: string;
}

export interface AdminEvent {
  id: number;
  event_type: string;
  detail: Record<string, unknown> | null;
  created_at: string | null;
  user_id: string | null;
  user_email: string | null;
  actor_email: string | null;
}

export type WatchFrequency = "daily" | "every_3_days" | "weekly";

export interface LeadWatch {
  id: string;
  name: string;
  frequency: WatchFrequency;
  max_new_per_run: number;
  status: "active" | "paused";
  paused_reason: string;
  next_run_at: string | null;
  last_run_at: string | null;
  last_run_id: string | null;
  last_new_count: number;
  total_new: number;
  unseen_new: number;
  runs_count: number;
  empty_streak: number;
  created_at: string;
  summary: {
    keyword: string;
    category: string;
    city: string;
    area: string;
    country: string;
    radius_km: number;
  };
}

export interface WatchList {
  watches: LeadWatch[];
  limit: number;
}

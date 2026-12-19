import type { FreshnessMode } from "./types";

/** Short, plain names for the categories the API knows (ids come from outreach.py). */
export const BUSINESS_TYPES: { id: string; label: string }[] = [
  { id: "restaurants", label: "Restaurants" },
  { id: "salons_spas", label: "Salons & spas" },
  { id: "dental_medical", label: "Dentists & clinics" },
  { id: "hotels", label: "Hotels" },
  { id: "fitness", label: "Gyms" },
  { id: "real_estate", label: "Real estate agents" },
  { id: "cafes", label: "Cafes & bakeries" },
  { id: "auto_repair", label: "Car repair" },
  { id: "law_accounting", label: "Lawyers & accountants" },
  { id: "retail_boutiques", label: "Shops" },
  { id: "education", label: "Schools & coaching" },
  { id: "events", label: "Event venues" },
];

const ALIASES: Record<string, string> = {
  restaurant: "restaurants",
  hotel: "hotels",
  gym: "fitness",
  salon: "salons_spas",
  salons: "salons_spas",
  cafe: "cafes",
  cafes: "cafes",
  "real estate": "real_estate",
  retail: "retail_boutiques",
};

/** Every type the search knows, best match first. With `all`, an empty or already chosen field shows the whole list. */
export function suggestBusinessTypes(text: string, trades: string[], all = false): { suggestions: { name: string }[] } {
  const q = text.trim().toLowerCase();
  const popular = BUSINESS_TYPES.map((t) => t.label);
  const names = [...new Set([...popular, ...trades])];
  const chosen = names.some((n) => n.toLowerCase() === q);
  if (all && (!q || chosen)) return { suggestions: names.map((name) => ({ name })) };
  if (!q || chosen) return { suggestions: [] };
  const starts = names.filter((t) => t.toLowerCase().startsWith(q));
  const inside = names.filter((t) => !starts.includes(t) && t.toLowerCase().includes(` ${q}`));
  return { suggestions: [...starts, ...inside].slice(0, all ? 20 : 6).map((name) => ({ name })) };
}

/** A known type uses its category; anything else is searched by the words typed. */
export function resolveBusiness(text: string): { category: string; keyword: string } {
  const clean = text.trim().toLowerCase();
  const known = BUSINESS_TYPES.find((t) => t.label.toLowerCase() === clean || t.id === clean);
  const id = known?.id ?? ALIASES[clean];
  return id ? { category: id, keyword: "" } : { category: "custom", keyword: text.trim() };
}

export const OFFER_IDEAS = [
  "Website design",
  "Online booking system",
  "Google Maps & local SEO",
  "WhatsApp customer follow-up",
  "Social media marketing",
];

export const CHECK_LEVELS: { id: FreshnessMode; title: string; text: string }[] = [
  { id: "fast_directory", title: "Quick", text: "Phone, address and website from public listings. Fastest." },
  { id: "balanced_crawl", title: "Standard", text: "Also opens each website to look for emails and WhatsApp." },
  { id: "deep_crawl", title: "Deep", text: "Also reads contact and about pages to find owner names. Slowest." },
];

export const RADIUS_KM = [2, 5, 10, 20];
export const LEAD_COUNTS = [10, 20, 40, 60];

export const COUNTRIES = [
  "Argentina", "Australia", "Austria", "Bahrain", "Bangladesh", "Belgium", "Brazil", "Bulgaria", "Canada", "Chile",
  "Colombia", "Costa Rica", "Croatia", "Cyprus", "Czechia", "Denmark", "Egypt", "Estonia", "Finland", "France",
  "Germany", "Ghana", "Greece", "Hong Kong", "Hungary", "Iceland", "India", "Indonesia", "Ireland", "Israel",
  "Italy", "Japan", "Jordan", "Kenya", "Kuwait", "Latvia", "Lithuania", "Luxembourg", "Malaysia", "Malta",
  "Mauritius", "Mexico", "Morocco", "Nepal", "Netherlands", "New Zealand", "Nigeria", "Norway", "Oman", "Pakistan",
  "Panama", "Peru", "Philippines", "Poland", "Portugal", "Qatar", "Romania", "Saudi Arabia", "Serbia", "Singapore",
  "Slovakia", "Slovenia", "South Africa", "South Korea", "Spain", "Sri Lanka", "Sweden", "Switzerland", "Taiwan",
  "Tanzania", "Thailand", "Turkey", "Uganda", "Ukraine", "United Arab Emirates", "United Kingdom", "United States",
  "Uruguay", "Vietnam",
];

const ZONE_COUNTRY: [RegExp, string][] = [
  [/^Asia\/(Kolkata|Calcutta)$/, "India"],
  [/^Asia\/Dubai$/, "United Arab Emirates"],
  [/^Asia\/Singapore$/, "Singapore"],
  [/^Asia\/Karachi$/, "Pakistan"],
  [/^Asia\/Dhaka$/, "Bangladesh"],
  [/^Asia\/(Kathmandu|Katmandu)$/, "Nepal"],
  [/^Europe\/London$/, "United Kingdom"],
  [/^Europe\/Berlin$/, "Germany"],
  [/^Europe\/Paris$/, "France"],
  [/^Europe\/Madrid$/, "Spain"],
  [/^Europe\/Rome$/, "Italy"],
  [/^Europe\/Amsterdam$/, "Netherlands"],
  [/^Europe\/Dublin$/, "Ireland"],
  [/^Australia\//, "Australia"],
  [/^Pacific\/Auckland$/, "New Zealand"],
  [/^America\/(Toronto|Vancouver|Edmonton|Winnipeg|Halifax)$/, "Canada"],
];

export function guessCountry(): string {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return ZONE_COUNTRY.find(([re]) => re.test(zone))?.[1] ?? "United States";
  } catch {
    return "United States";
  }
}

/** Links used across the site: /workspace?preset=... */
export const PRESETS: Record<string, { business: string; city: string; country: string; area: string }> = {
  "austin-restaurants": { business: "Restaurants", city: "Austin", country: "United States", area: "" },
  "london-dental": { business: "Dentists & clinics", city: "London", country: "United Kingdom", area: "" },
  "dubai-hotels": { business: "Hotels", city: "Dubai", country: "United Arab Emirates", area: "" },
  "bengaluru-cafes": { business: "Cafes & bakeries", city: "Bengaluru", country: "India", area: "" },
};

export interface SavedSearch {
  business: string;
  city: string;
  region: string;
  country: string;
  area: string;
  offer: string;
  senderName: string;
  senderCompany: string;
}

const SAVED_KEY = "tc_leads_last_search";

export function loadSavedSearch(): Partial<SavedSearch> {
  try {
    return JSON.parse(localStorage.getItem(SAVED_KEY) || "{}") as Partial<SavedSearch>;
  } catch {
    return {};
  }
}

export function saveSearch(value: SavedSearch): void {
  try {
    localStorage.setItem(SAVED_KEY, JSON.stringify(value));
  } catch {
    // private browsing: nothing to remember
  }
}

export type RecentSearch = Pick<SavedSearch, "business" | "city" | "region" | "country" | "area">;

const RECENT_KEY = "tc_leads_recent_searches";

export function loadRecentSearches(): RecentSearch[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]");
    return Array.isArray(list) ? (list as RecentSearch[]).filter((r) => r?.business && r?.city) : [];
  } catch {
    return [];
  }
}

/** Newest first, no doubles, at most five. Kept on this device only. */
export function addRecentSearches(added: RecentSearch[]): void {
  const key = (r: RecentSearch) => [r.business, r.city, r.region, r.country, r.area].join("|").toLowerCase();
  const all = [...added, ...loadRecentSearches()];
  const unique = all.filter((r, i) => all.findIndex((x) => key(x) === key(r)) === i);
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(unique.slice(0, 5)));
  } catch {
    // private browsing: nothing to remember
  }
}

/** "dental_medical" -> "Dental medical"; a typed search keeps the typed words. */
export function runTitle(run: { category: string; custom_keyword?: string | null; leads?: { category?: string }[] }): string {
  const raw = run.custom_keyword || run.leads?.[0]?.category || run.category;
  const words = raw.replace(/_/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Building2,
  CalendarDays,
  Car,
  Check,
  CheckCircle2,
  Coffee,
  Coins,
  Compass,
  Dumbbell,
  FileSpreadsheet,
  GraduationCap,
  Home,
  Loader2,
  Lock,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  Scale,
  Scissors,
  ShoppingBag,
  Sparkles,
  Stethoscope,
  Utensils,
  Zap,
} from "lucide-react";
import {
  createCrawlRun,
  fetchCategories,
  fetchCurrentUser,
  getApiBase,
  getAuthToken,
  getCachedUser,
  previewGeocode,
} from "@/lib/api";
import type {
  CategoryOption,
  CrawlRunSummary,
  CreateRunPayload,
  FreshnessMode,
  GeocodePreviewResponse,
  UserAccount,
} from "@/lib/types";
import { UpgradeModal } from "./UpgradeModal";

const COUNTRY_QUICK_PICKS = [
  "United States",
  "India",
  "United Kingdom",
  "United Arab Emirates",
  "Canada",
  "Australia",
  "Germany",
  "Singapore",
];

const QUICK_PRESETS: Record<
  string,
  {
    label: string;
    category: string;
    country: string;
    city: string;
    area: string;
    pitch: string;
  }
> = {
  "austin-restaurants": {
    label: "Restaurants · Austin",
    category: "restaurants",
    country: "United States",
    city: "Austin",
    area: "South Congress",
    pitch: "Direct table reservation & zero-commission online ordering system",
  },
  "london-dental": {
    label: "Dental · London",
    category: "dental_medical",
    country: "United Kingdom",
    city: "London",
    area: "Soho",
    pitch: "Automated patient recall & online appointment booking workflow",
  },
  "dubai-hotels": {
    label: "Hotels · Dubai",
    category: "hotels",
    country: "United Arab Emirates",
    city: "Dubai",
    area: "Al Fahidi",
    pitch: "Direct-booking engine to cut OTA commission fees by 15-20%",
  },
  "bengaluru-cafes": {
    label: "Cafes · Bengaluru",
    category: "cafes",
    country: "India",
    city: "Bengaluru",
    area: "Indiranagar",
    pitch: "WhatsApp loyalty rewards & morning pre-order mobile flow",
  },
};

const OFFER_CHIPS = [
  "Mobile-friendly website redesign",
  "Online booking & direct orders",
  "Local SEO & Google Maps growth",
  "WhatsApp customer follow-up system",
  "Social media marketing & ads",
];

const FRESHNESS_MODES: {
  id: FreshnessMode;
  title: string;
  timing: string;
  summary: string;
  recommended?: boolean;
}[] = [
  {
    id: "fast_directory",
    title: "Quick Listing Lookup",
    timing: "~4 sec",
    summary:
      "Fastest scan — pulls listed phones, addresses, and websites straight from live business directories.",
  },
  {
    id: "balanced_crawl",
    title: "Standard Contact Check",
    timing: "~12 sec",
    summary:
      "Checks business websites to extract emails, WhatsApp links, social handles, and missing booking buttons.",
    recommended: true,
  },
  {
    id: "deep_crawl",
    title: "Deep Owner & Contact Audit",
    timing: "~25 sec",
    summary:
      "Inspects homepages plus contact and about pages to find owner names, direct emails, and deeper sales clues.",
  },
];

const RADIUS_OPTIONS = [
  { km: 2, label: "2 km", tag: "District" },
  { km: 5, label: "5 km", tag: "City Core" },
  { km: 10, label: "10 km", tag: "Metro" },
  { km: 20, label: "20 km", tag: "Greater Area" },
];

function CategoryIcon({ id }: { id: string }) {
  const cls = "h-4 w-4";
  switch (id) {
    case "restaurants":
      return <Utensils className={cls} />;
    case "cafes":
      return <Coffee className={cls} />;
    case "dental_medical":
      return <Stethoscope className={cls} />;
    case "salons_spas":
      return <Scissors className={cls} />;
    case "hotels":
      return <Building2 className={cls} />;
    case "fitness":
      return <Dumbbell className={cls} />;
    case "real_estate":
      return <Home className={cls} />;
    case "auto_repair":
      return <Car className={cls} />;
    case "law_accounting":
      return <Scale className={cls} />;
    case "retail":
      return <ShoppingBag className={cls} />;
    case "education":
      return <GraduationCap className={cls} />;
    case "events":
      return <CalendarDays className={cls} />;
    default:
      return <Plus className={cls} />;
  }
}

export function IntakeWorkbench() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [category, setCategory] = useState<string>("restaurants");
  const [customKeyword, setCustomKeyword] = useState<string>("");
  const [pitchGoal, setPitchGoal] = useState<string>(
    "Direct table reservation & zero-commission online ordering system"
  );
  const [pitchEditedManually, setPitchEditedManually] = useState(false);

  const [country, setCountry] = useState<string>("United States");
  const [city, setCity] = useState<string>("Austin");
  const [area, setArea] = useState<string>("South Congress");
  const [radiusKm, setRadiusKm] = useState<number>(5);

  const [geoLoading, setGeoLoading] = useState(false);
  const [geoPreview, setGeoPreview] = useState<GeocodePreviewResponse | null>(null);

  const [freshnessMode, setFreshnessMode] = useState<FreshnessMode>("balanced_crawl");
  const [targetCount, setTargetCount] = useState<number>(20);
  const [requirePhoneOrEmail, setRequirePhoneOrEmail] = useState<boolean>(false);
  const [onlyMissingWebsite, setOnlyMissingWebsite] = useState<boolean>(false);
  const [deduplicateAcrossRuns, setDeduplicateAcrossRuns] = useState<boolean>(true);
  const [senderName, setSenderName] = useState<string>("Alex");
  const [senderCompany, setSenderCompany] = useState<string>("Northline Digital");

  const [submitting, setSubmitting] = useState(false);
  const [activeRunId, setActiveRunId] = useState<string | null>(null);
  const [liveRun, setLiveRun] = useState<Partial<CrawlRunSummary> | null>(null);
  const [user, setUser] = useState<UserAccount | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [cameFromQuickSearch, setCameFromQuickSearch] = useState(false);
  const pendingLaunchRef = useRef(false);

  useEffect(() => {
    fetchCategories()
      .then((cats) => setCategories(cats))
      .catch(() => {
        setCategories([
          {
            id: "restaurants",
            label: "Restaurants & Dining",
            description: "Independent restaurants, bistros, and dining venues.",
            default_pitch: "Direct table reservation & zero-commission online ordering system",
          },
        ]);
      });
  }, []);

  useEffect(() => {
    const cached = getCachedUser();
    if (cached) {
      setUser(cached);
      setSenderName((prev) => (prev === "Alex" && cached.name ? cached.name : prev));
      setSenderCompany((prev) =>
        prev === "Northline Digital" && cached.company ? cached.company : prev
      );
    }
    fetchCurrentUser()
      .then((u) => {
        setUser(u);
        if (u) {
          setSenderName((prev) => (prev === "Alex" && u.name ? u.name : prev));
          setSenderCompany((prev) =>
            prev === "Northline Digital" && u.company ? u.company : prev
          );
        }
      })
      .finally(() => setAuthReady(true));

    function onAuthChanged(e: Event) {
      const custom = e as CustomEvent<UserAccount | null>;
      setUser(custom.detail ?? getCachedUser());
    }
    window.addEventListener("vantage_auth_changed", onAuthChanged);
    return () => window.removeEventListener("vantage_auth_changed", onAuthChanged);
  }, []);

  useEffect(() => {
    const pKey = searchParams.get("preset");
    if (pKey && QUICK_PRESETS[pKey]) {
      const p = QUICK_PRESETS[pKey];
      setCategory(p.category);
      setCountry(p.country);
      setCity(p.city);
      setArea(p.area);
      setPitchGoal(p.pitch);
      setPitchEditedManually(true);
      setCameFromQuickSearch(true);
      return;
    }
    const qCat = searchParams.get("category");
    const qCity = searchParams.get("city");
    const qCountry = searchParams.get("country");
    if (qCat || qCity || qCountry) {
      if (qCat) setCategory(qCat);
      if (qCity) {
        setCity(qCity);
        setArea("");
      }
      if (qCountry) setCountry(qCountry);
      setCameFromQuickSearch(true);
    }
  }, [searchParams]);

  // Auto-verify city & country debounced in background
  useEffect(() => {
    setGeoPreview(null);
    if (!country.trim() || !city.trim()) return;
    let active = true;
    const timer = setTimeout(() => {
      setGeoLoading(true);
      previewGeocode({
        country: country.trim(),
        city: city.trim(),
        area: area.trim(),
      })
        .then((res) => {
          if (active) setGeoPreview(res);
        })
        .catch(() => {})
        .finally(() => {
          if (active) setGeoLoading(false);
        });
    }, 550);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [country, city, area]);

  function applyPreset(pKey: string) {
    const p = QUICK_PRESETS[pKey];
    if (!p) return;
    setErrorMsg(null);
    setCategory(p.category);
    setCountry(p.country);
    setCity(p.city);
    setArea(p.area);
    setPitchGoal(p.pitch);
    setPitchEditedManually(true);
    setCameFromQuickSearch(true);
  }

  function handleSelectCategory(catId: string) {
    setCategory(catId);
    setErrorMsg(null);
    if (!pitchEditedManually) {
      const found = categories.find((c) => c.id === catId);
      if (found) {
        setPitchGoal(found.default_pitch);
      } else if (catId === "custom") {
        setPitchGoal("Custom digital growth & lead capture service");
      }
    }
  }

  async function verifyLocation(): Promise<GeocodePreviewResponse | null> {
    if (!country.trim() || !city.trim()) {
      setErrorMsg("Enter both a Country and a City before verifying.");
      return null;
    }
    setErrorMsg(null);
    setGeoLoading(true);
    try {
      const res = await previewGeocode({
        country: country.trim(),
        city: city.trim(),
        area: area.trim(),
      });
      setGeoPreview(res);
      if (!res.valid) {
        setErrorMsg(res.message);
        return null;
      }
      return res;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not verify location.";
      setErrorMsg(msg);
      return null;
    } finally {
      setGeoLoading(false);
    }
  }

  async function handleContinueStep() {
    setErrorMsg(null);
    if (step === 1) {
      if (category === "custom" && !customKeyword.trim()) {
        setErrorMsg("Please enter a custom business type.");
        return;
      }
      if (pitchGoal.trim().length < 3) {
        setErrorMsg("Describe briefly what you are offering.");
        return;
      }
      setStep(2);
      return;
    }

    if (step === 2) {
      if (!country.trim() || !city.trim()) {
        setErrorMsg("Enter both a Country and a City to target.");
        return;
      }
      if (!geoPreview?.valid) {
        const res = await verifyLocation();
        if (!res?.valid) return;
      }
      setStep(3);
    }
  }

  async function launchSearch(activeUser: UserAccount | null = user) {
    setErrorMsg(null);

    if (category === "custom" && !customKeyword.trim()) {
      setStep(1);
      setErrorMsg("Enter a custom business type first.");
      return;
    }
    if (!country.trim() || !city.trim()) {
      setStep(2);
      setErrorMsg("Enter both a Country and a City.");
      return;
    }

    // Guests get one free search (checked by the server); accounts spend credits.
    const isGuest = !getAuthToken() || !activeUser;
    if (!isGuest && activeUser.credits_remaining <= 0) {
      setUpgradeOpen(true);
      return;
    }

    setSubmitting(true);
    const effectiveCount = isGuest
      ? Math.min(targetCount, 10)
      : activeUser.plan === "free_trial"
      ? Math.min(targetCount, 20)
      : Math.min(targetCount, Math.max(1, activeUser.credits_remaining));

    const payload: CreateRunPayload = {
      category,
      custom_keyword: customKeyword.trim(),
      country: country.trim(),
      city: city.trim(),
      area: area.trim(),
      radius_km: radiusKm,
      target_count: effectiveCount,
      freshness_mode: freshnessMode,
      require_phone_or_email: requirePhoneOrEmail,
      only_missing_website: onlyMissingWebsite,
      deduplicate_across_runs: deduplicateAcrossRuns,
      pitch_goal: pitchGoal.trim(),
      sender_name: senderName.trim() || activeUser?.name || "Alex",
      sender_company: senderCompany.trim() || activeUser?.company || "Your Company",
    };

    try {
      const { run_id } = await createCrawlRun(payload);
      setStep(3);
      setActiveRunId(run_id);
      setLiveRun({
        id: run_id,
        status: "running",
        progress_pct: 6,
        current_stage: "Confirming city & dialing prefix",
        logs: [
          {
            ts: new Date().toISOString(),
            message: `Starting search for ${selectedCategoryLabel} in ${city}, ${country}...`,
          },
        ],
      });

      const streamToken = getAuthToken();
      const es = new EventSource(
        `${getApiBase()}/api/runs/${encodeURIComponent(run_id)}/stream${
          streamToken ? `?token=${encodeURIComponent(streamToken)}` : ""
        }`,
      );
      es.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data) as Partial<CrawlRunSummary>;
          setLiveRun(data);
          if (data.status === "completed") {
            es.close();
            fetchCurrentUser().catch(() => {});
            setTimeout(() => {
              router.push(`/runs/${run_id}`);
            }, 600);
          } else if (data.status === "failed") {
            es.close();
            setSubmitting(false);
            setActiveRunId(null);
            setErrorMsg(data.error_message || "Search could not finish. Please try again.");
          }
        } catch {
          // ignore
        }
      };
      es.onerror = () => {
        es.close();
        setTimeout(() => {
          router.push(`/runs/${run_id}`);
        }, 1200);
      };
    } catch (err) {
      setSubmitting(false);
      const msg = err instanceof Error ? err.message : "Failed to start search.";
      const lower = msg.toLowerCase();
      if (lower.includes("free guest search")) {
        // Guest already used the free try: sign up, then the search starts.
        pendingLaunchRef.current = true;
        setUpgradeOpen(true);
      } else if (lower.includes("credit") || lower.includes("sign in")) {
        setUpgradeOpen(true);
      }
      setErrorMsg(msg);
    }
  }

  const selectedCategoryLabel =
    category === "custom"
      ? customKeyword || "Custom Business"
      : categories.find((c) => c.id === category)?.label || "Restaurants & Dining";

  const previewPitch = useMemo(() => {
    const cleanOffer = (pitchGoal || "grow direct customer bookings").replace(/\.$/, "");
    const cleanCity = area ? `${area}, ${city}` : city || "your city";
    const sampleBiz =
      category === "dental_medical"
        ? "BrightSmile Dental"
        : category === "cafes"
        ? "Roast & Crumb Cafe"
        : category === "salons_spas"
        ? "Velvet Glow Studio"
        : "Southside Bistro";

    return `Hi ${sampleBiz} team, ${senderName || "Alex"} from ${
      senderCompany || "Your Company"
    } here. I was looking at ${selectedCategoryLabel.toLowerCase()} in ${cleanCity} and wanted to share a quick idea around ${cleanOffer}. Open to a quick look?`;
  }, [category, selectedCategoryLabel, area, city, pitchGoal, senderName, senderCompany]);

  const stepsMeta = [
    {
      num: 1 as const,
      title: "Who & What You Sell",
      value: selectedCategoryLabel,
      done: step > 1,
    },
    {
      num: 2 as const,
      title: "Target Location",
      value: city ? `${area ? `${area}, ` : ""}${city}` : "Pick a city",
      done: step > 2,
    },
    {
      num: 3 as const,
      title: "Quality & Launch",
      value: `${targetCount} leads · ${
        freshnessMode === "fast_directory"
          ? "Quick Lookup"
          : freshnessMode === "deep_crawl"
          ? "Deep Audit"
          : "Standard Check"
      }`,
      done: liveRun?.status === "completed",
    },
  ];

  const livePct = liveRun?.progress_pct ?? 8;
  const activeMilestone =
    livePct >= 82 ? 4 : livePct >= 48 ? 3 : livePct >= 20 ? 2 : 1;

  return (
    <div className="mx-auto max-w-[1320px] px-4 py-7 sm:px-6 lg:px-8">
      {/* TOP HEADER + PRESETS */}
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-[#E4E1D8] pb-5">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 font-mono text-[10.5px] font-semibold uppercase tracking-[0.1em] text-emerald-800">
            <Sparkles className="h-3.5 w-3.5" />
            Lead Studio · {activeRunId ? "Generating List" : `Step ${step} of 3`}
          </div>
          <h1 className="mt-2 text-[26px] font-extrabold tracking-[-0.03em] text-[#111216] sm:text-[34px]">
            Build a clean customer list in seconds.
          </h1>
          <p className="mt-1 max-w-2xl text-[14px] text-[#4B4F5C]">
            Pick an industry, choose any city, and get public phones, emails, an Excel download, and 1-click WhatsApp &amp; Email messages.
          </p>
        </div>

        {!activeRunId ? (
          <div className="flex flex-col items-start gap-1.5 sm:items-end">
            <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#7C8190]">
              <Zap className="h-3 w-3 text-amber-600" />
              Try an Instant Example
            </span>
            <div className="flex flex-wrap gap-1.5">
              {Object.entries(QUICK_PRESETS).map(([key, p]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => applyPreset(key)}
                  className="rounded-xl border border-[#E4E1D8] bg-white px-3 py-1.5 text-[12px] font-semibold text-[#4B4F5C] shadow-2xs transition-all hover:border-emerald-600 hover:text-emerald-700"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </div>

      {/* EXPRESS LAUNCH BANNER WHEN COMING FROM HOMEPAGE OR PRESET */}
      {cameFromQuickSearch && !activeRunId ? (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-gradient-to-r from-emerald-50 via-white to-blue-50/40 px-5 py-3.5 shadow-2xs">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
              <Zap className="h-4 w-4" />
            </span>
            <div>
              <div className="text-[13.5px] font-bold text-[#111216]">
                Express Setup Ready: {selectedCategoryLabel} in {city}, {country}
              </div>
              <div className="text-[12px] text-[#4B4F5C]">
                Customize filters below, or launch right now with smart defaults.
              </div>
            </div>
          </div>
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <button
              type="button"
              onClick={() => setStep(3)}
              className="flex-1 rounded-xl border border-[#E4E1D8] bg-white px-3.5 py-2 text-[12.5px] font-semibold text-[#111216] hover:border-[#111216] sm:flex-none"
            >
              Review Options
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => launchSearch(user)}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-[12.5px] font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-60 sm:flex-none"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Find Leads Now
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      ) : null}

      {/* ACCOUNT & CREDITS BAR */}
      {authReady && !user ? (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-200/80 bg-amber-50/60 px-5 py-3.5">
          <div>
            <div className="text-[13.5px] font-bold text-[#111216]">
              Try 1 search free, no sign-up needed (up to 10 businesses)
            </div>
            <p className="text-[12px] text-[#4B4F5C]">
              Then create a free account for 25 lead credits. Your city &amp; industry selections stay saved.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/login?next=/workspace"
              className="rounded-xl border border-[#E4E1D8] bg-white px-3.5 py-1.5 text-[12.5px] font-semibold text-[#111216] hover:border-[#111216]"
            >
              Log In
            </Link>
            <button
              type="button"
              onClick={() => setUpgradeOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-[12.5px] font-bold text-white hover:bg-emerald-700"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Start Free (25 Credits)
            </button>
          </div>
        </div>
      ) : authReady && user ? (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E4E1D8] bg-white px-5 py-3">
          <div className="flex flex-wrap items-center gap-2.5 text-[13px]">
            <Coins className="h-4 w-4 text-emerald-600" />
            <span className="font-bold text-[#111216]">
              {user.credits_remaining.toLocaleString()} credits left
            </span>
            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-mono text-[10.5px] font-semibold text-emerald-800">
              {user.plan_label}
            </span>
            {user.plan === "free_trial" ? (
              <span className="text-[12px] text-[#4B4F5C]">
                · Unlocks first 5 leads per campaign + previews remaining matches blurred
              </span>
            ) : null}
          </div>
          {user.plan === "free_trial" ? (
            <button
              type="button"
              onClick={() => setUpgradeOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#111216] px-3 py-1.5 text-[12px] font-bold text-white hover:bg-emerald-700"
            >
              <Lock className="h-3 w-3 text-emerald-400" />
              Unlock Full Lists &amp; Excel
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-7 lg:grid-cols-12">
        {/* MAIN FORM WORKBENCH */}
        <section className="lg:col-span-8">
          <div className="paper-card rounded-2xl p-4 sm:rounded-3xl sm:p-8">
            {/* INTERACTIVE STEP PILLS */}
            {!activeRunId ? (
              <div className="mb-6 grid grid-cols-1 gap-1.5 rounded-2xl border border-[#E4E1D8] bg-[#FAF9F5] p-1.5 sm:grid-cols-3 sm:gap-2">
                {stepsMeta.map((s) => {
                  const active = step === s.num;
                  return (
                    <button
                      key={s.num}
                      type="button"
                      onClick={() => {
                        setErrorMsg(null);
                        setStep(s.num);
                      }}
                      className={`flex items-center gap-2 rounded-xl px-3 py-2 text-left transition-all ${
                        active
                          ? "bg-white text-[#111216] shadow-xs ring-1 ring-[#E4E1D8]"
                          : s.done
                          ? "text-emerald-800 hover:bg-white/60"
                          : "text-[#7C8190] hover:text-[#111216]"
                      }`}
                    >
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-bold ${
                          s.done
                            ? "bg-emerald-600 text-white"
                            : active
                            ? "bg-[#111216] text-white"
                            : "border border-[#D5D1C5] bg-white text-[#7C8190]"
                        }`}
                      >
                        {s.done ? <Check className="h-3.5 w-3.5" /> : s.num}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-[12.5px] font-bold">{s.title}</div>
                        <div className="truncate text-[11px] text-[#7C8190]">
                          {s.value}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : null}

            {errorMsg ? (
              <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] text-rose-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <span>{errorMsg}</span>
              </div>
            ) : null}

            <AnimatePresence mode="wait">
              {activeRunId ? (
                /* CLEAN LIGHT-THEME PROGRESS STUDIO */
                <motion.div
                  key="running"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-6"
                >
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <span className="inline-flex items-center gap-2 rounded-full bg-emerald-100 px-3 py-1 font-mono text-[11px] font-bold text-emerald-800">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Building Your Lead Sheet
                      </span>
                      <h2 className="mt-2.5 text-[24px] font-extrabold text-[#111216]">
                        Finding {selectedCategoryLabel} in {city}
                      </h2>
                      <p className="mt-0.5 text-[13.5px] text-[#4B4F5C]">
                        {liveRun?.current_stage || "Gathering public contacts and crafting outreach drafts..."}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="font-mono text-[34px] font-bold tabular-nums text-emerald-700">
                        {livePct}%
                      </span>
                    </div>
                  </div>

                  <div className="h-3 w-full overflow-hidden rounded-full bg-[#ECE9E0]">
                    <div
                      className="h-full rounded-full bg-emerald-600 transition-all duration-300"
                      style={{ width: `${Math.max(8, livePct)}%` }}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    {[
                      { num: 1, label: "Confirm City" },
                      { num: 2, label: "Find Businesses" },
                      { num: 3, label: "Check Websites" },
                      { num: 4, label: "Draft Pitches" },
                    ].map((m) => {
                      const done = activeMilestone > m.num || liveRun?.status === "completed";
                      const active = activeMilestone === m.num && liveRun?.status !== "completed";
                      return (
                        <div
                          key={m.num}
                          className={`rounded-xl border px-3.5 py-3 text-[12.5px] font-semibold ${
                            done
                              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                              : active
                              ? "border-[#111216] bg-white text-[#111216] shadow-xs"
                              : "border-[#E4E1D8] bg-[#FAF9F5] text-[#7C8190]"
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            {done ? (
                              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                            ) : active ? (
                              <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />
                            ) : (
                              <span className="h-2 w-2 rounded-full bg-[#D5D1C5]" />
                            )}
                            <span>{m.label}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="rounded-2xl border border-[#E4E1D8] bg-[#FAF9F5] p-4">
                    <div className="mb-2 font-mono text-[10.5px] font-semibold uppercase tracking-wider text-[#7C8190]">
                      Live Activity Feed
                    </div>
                    <div className="max-h-44 space-y-1.5 overflow-y-auto text-[12.5px] text-[#272A34]">
                      {(liveRun?.logs || []).map((entry, idx) => (
                        <div key={idx} className="flex items-start gap-2.5">
                          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600" />
                          <span>{entry.message}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </motion.div>
              ) : step === 1 ? (
                /* STEP 1: COMPACT VISUAL INDUSTRY GRID + OFFER */
                <motion.div
                  key="step1"
                  initial={{ opacity: 0, x: 8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -8 }}
                  transition={{ duration: 0.18 }}
                >
                  <div>
                    <h2 className="text-[20px] font-bold tracking-[-0.02em] text-[#111216]">
                      1. Who do you want to reach?
                    </h2>
                    <p className="mt-0.5 text-[13.5px] text-[#4B4F5C]">
                      Pick an industry below or add your own custom business type.
                    </p>
                  </div>

                  <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3">
                    {categories.map((cat) => {
                      const selected = category === cat.id;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => handleSelectCategory(cat.id)}
                          className={`group flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-all ${
                            selected
                              ? "border-emerald-600 bg-emerald-50/80 text-emerald-950 ring-1 ring-emerald-600"
                              : "border-[#E4E1D8] bg-[#FAF9F5] text-[#111216] hover:border-[#111216] hover:bg-white"
                          }`}
                        >
                          <span
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                              selected
                                ? "bg-emerald-600 text-white"
                                : "bg-white text-[#4B4F5C] border border-[#E4E1D8] group-hover:text-emerald-700"
                            }`}
                          >
                            <CategoryIcon id={cat.id} />
                          </span>
                          <span className="truncate text-[12.5px] font-semibold">
                            {cat.label}
                          </span>
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      onClick={() => handleSelectCategory("custom")}
                      className={`col-span-1 flex items-center justify-between rounded-xl border border-dashed px-3.5 py-2.5 text-left transition-all sm:col-span-2 md:col-span-3 ${
                        category === "custom"
                          ? "border-emerald-600 bg-emerald-50/80 ring-1 ring-emerald-600"
                          : "border-[#C9C5B9] bg-[#FAF9F5] hover:border-[#111216]"
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                          <Plus className="h-4 w-4" />
                        </span>
                        <div>
                          <div className="text-[13px] font-semibold text-[#111216]">
                            Any Other Business Type (Custom Keyword)
                          </div>
                          <div className="text-[11.5px] text-[#4B4F5C]">
                            e.g. Pet Groomers, Solar Installers, Pharmacies, Plumbers, Coworking
                          </div>
                        </div>
                      </div>
                      <span className="rounded-md bg-blue-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-blue-700">
                        CUSTOM
                      </span>
                    </button>
                  </div>

                  {category === "custom" ? (
                    <div className="mt-4">
                      <label className="block text-[12px] font-semibold text-[#111216]">
                        Type Business Keyword *
                      </label>
                      <input
                        type="text"
                        value={customKeyword}
                        onChange={(e) => setCustomKeyword(e.target.value)}
                        placeholder="e.g. Veterinarian, Coworking, Pharmacy, Jewelry"
                        className="mt-1.5 w-full rounded-xl border border-[#E4E1D8] bg-[#FAF9F5] px-3.5 py-2.5 text-[14px] text-[#111216] outline-none focus:border-emerald-600 focus:bg-white"
                      />
                    </div>
                  ) : null}

                  <div className="mt-6 border-t border-[#ECE9E0] pt-5">
                    <label className="block text-[13.5px] font-bold text-[#111216]">
                      What service or product are you offering them? *
                    </label>
                    <p className="mt-0.5 text-[12px] text-[#4B4F5C]">
                      Toolyconvert Leads writes your Email and WhatsApp messages around this exact offer.
                    </p>
                    <input
                      type="text"
                      value={pitchGoal}
                      onChange={(e) => {
                        setPitchGoal(e.target.value);
                        setPitchEditedManually(true);
                      }}
                      placeholder="e.g. Mobile-friendly website redesign & local SEO"
                      className="mt-2 w-full rounded-xl border border-[#E4E1D8] bg-[#FAF9F5] px-3.5 py-2.5 text-[14px] text-[#111216] outline-none focus:border-emerald-600 focus:bg-white"
                    />
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {OFFER_CHIPS.map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => {
                            setPitchGoal(chip);
                            setPitchEditedManually(true);
                          }}
                          className={`rounded-lg border px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                            pitchGoal === chip
                              ? "border-emerald-600 bg-emerald-50 text-emerald-800 font-semibold"
                              : "border-[#E4E1D8] bg-white text-[#4B4F5C] hover:border-[#111216]"
                          }`}
                        >
                          + {chip}
                        </button>
                      ))}
                    </div>
                  </div>
                </motion.div>
              ) : step === 2 ? (
                /* STEP 2: TARGET CITY & AUTO-VERIFIED LOCATION */
                <motion.div
                  key="step2"
                  initial={{ opacity: 0, x: 8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -8 }}
                  transition={{ duration: 0.18 }}
                >
                  <div>
                    <h2 className="text-[20px] font-bold tracking-[-0.02em] text-[#111216]">
                      2. Where should we find customers?
                    </h2>
                    <p className="mt-0.5 text-[13.5px] text-[#4B4F5C]">
                      Pick a country and city — Toolyconvert Leads automatically verifies map coordinates &amp; WhatsApp dialing codes as you type.
                    </p>
                  </div>

                  <div className="mt-5">
                    <span className="text-[12px] font-semibold text-[#111216]">Country *</span>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {COUNTRY_QUICK_PICKS.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setCountry(c)}
                          className={`rounded-lg border px-2.5 py-1 text-[12px] font-medium transition-colors ${
                            country.toLowerCase() === c.toLowerCase()
                              ? "border-emerald-600 bg-emerald-600 font-semibold text-white"
                              : "border-[#E4E1D8] bg-[#FAF9F5] text-[#4B4F5C] hover:border-[#111216]"
                          }`}
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                    <input
                      type="text"
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      placeholder="Or type any country..."
                      className="mt-2.5 w-full rounded-xl border border-[#E4E1D8] bg-[#FAF9F5] px-3.5 py-2.5 text-[14px] text-[#111216] outline-none focus:border-emerald-600 focus:bg-white"
                    />
                  </div>

                  <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-[12px] font-semibold text-[#111216]">City *</label>
                      <input
                        type="text"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder="e.g. Austin, Bengaluru, London, Dubai"
                        className="mt-1.5 w-full rounded-xl border border-[#E4E1D8] bg-[#FAF9F5] px-3.5 py-2.5 text-[14px] text-[#111216] outline-none focus:border-emerald-600 focus:bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-semibold text-[#111216]">
                        Neighborhood / Street{" "}
                        <span className="font-normal text-[#7C8190]">(Optional)</span>
                      </label>
                      <input
                        type="text"
                        value={area}
                        onChange={(e) => setArea(e.target.value)}
                        placeholder="e.g. Indiranagar, Soho, Downtown"
                        className="mt-1.5 w-full rounded-xl border border-[#E4E1D8] bg-[#FAF9F5] px-3.5 py-2.5 text-[14px] text-[#111216] outline-none focus:border-emerald-600 focus:bg-white"
                      />
                    </div>
                  </div>

                  <div className="mt-5">
                    <div className="flex items-center justify-between">
                      <span className="text-[12px] font-semibold text-[#111216]">
                        Search Area Size
                      </span>
                      <span className="font-mono text-[12px] font-bold text-emerald-700">
                        {radiusKm} km radius
                      </span>
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {RADIUS_OPTIONS.map((r) => (
                        <button
                          key={r.km}
                          type="button"
                          onClick={() => setRadiusKm(r.km)}
                          className={`rounded-xl border px-2 py-2.5 text-center transition-colors ${
                            radiusKm === r.km
                              ? "border-emerald-600 bg-emerald-50 text-emerald-900 ring-1 ring-emerald-600"
                              : "border-[#E4E1D8] bg-[#FAF9F5] text-[#4B4F5C] hover:border-[#111216]"
                          }`}
                        >
                          <div className="font-mono text-[13px] font-bold">{r.label}</div>
                          <div className="text-[10.5px] opacity-80">{r.tag}</div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div
                    className={`mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 ${
                      geoPreview?.valid
                        ? "border-emerald-200 bg-emerald-50/70"
                        : "border-[#E4E1D8] bg-[#FAF9F5]"
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      {geoLoading ? (
                        <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-emerald-700" />
                      ) : geoPreview?.valid ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      ) : (
                        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#4B4F5C]" />
                      )}
                      <div>
                        <p className="text-[13px] font-semibold text-[#111216]">
                          {geoLoading
                            ? "Checking location..."
                            : geoPreview?.valid
                            ? `Verified: ${geoPreview.display_name}`
                            : "Enter a city above to auto-verify coordinates"}
                        </p>
                        <p className="text-[12px] text-[#4B4F5C]">
                          {geoPreview?.valid && geoPreview.dial_code
                            ? `International WhatsApp code +${geoPreview.dial_code} detected automatically.`
                            : "Ensures every WhatsApp number is formatted cleanly."}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={verifyLocation}
                      disabled={geoLoading}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E1D8] bg-white px-3 py-1.5 text-[12px] font-semibold text-[#111216] hover:border-[#111216]"
                    >
                      <Compass className="h-3.5 w-3.5" />
                      Re-check
                    </button>
                  </div>
                </motion.div>
              ) : (
                /* STEP 3: QUALITY, VOLUME, SENDER INFO & LAUNCH */
                <motion.div
                  key="step3"
                  initial={{ opacity: 0, x: 8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -8 }}
                  transition={{ duration: 0.18 }}
                >
                  <div>
                    <h2 className="text-[20px] font-bold tracking-[-0.02em] text-[#111216]">
                      3. Choose detail level &amp; launch search
                    </h2>
                    <p className="mt-0.5 text-[13.5px] text-[#4B4F5C]">
                      Pick how deeply Toolyconvert Leads checks websites and set your sender signature.
                    </p>
                  </div>

                  <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    {FRESHNESS_MODES.map((m) => {
                      const active = freshnessMode === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setFreshnessMode(m.id)}
                          className={`flex flex-col justify-between rounded-xl border p-3.5 text-left transition-all ${
                            active
                              ? "border-emerald-600 bg-emerald-50/75 ring-1 ring-emerald-600"
                              : "border-[#E4E1D8] bg-[#FAF9F5] hover:border-[#111216]"
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[13px] font-bold text-[#111216]">
                                {m.title}
                              </span>
                              <span className="font-mono text-[10.5px] font-semibold text-emerald-700">
                                {m.timing}
                              </span>
                            </div>
                            <p className="mt-1.5 text-[11.5px] leading-snug text-[#4B4F5C]">
                              {m.summary}
                            </p>
                          </div>
                          {m.recommended ? (
                            <span className="mt-2.5 inline-block w-fit rounded bg-emerald-600 px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-white">
                              RECOMMENDED
                            </span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-[12px] font-semibold text-[#111216]">
                          Businesses to Find
                        </span>
                        {!user ? (
                          <span className="text-[11px] font-medium text-emerald-700">
                            Free try: up to 10, top 3 shown
                          </span>
                        ) : user.plan === "free_trial" ? (
                          <span className="text-[11px] font-medium text-emerald-700">
                            Top {user.unlocked_per_run} shown in full, rest blurred
                          </span>
                        ) : null}
                      </div>
                      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                        {[10, 20, 40, 60].map((cnt) => {
                          const trialLocked = !user ? cnt > 10 : user.plan === "free_trial" && cnt > 20;
                          const active = targetCount === cnt;
                          return (
                            <button
                              key={cnt}
                              type="button"
                              onClick={() =>
                                trialLocked ? setUpgradeOpen(true) : setTargetCount(cnt)
                              }
                              className={`flex items-center justify-center gap-1 rounded-xl border py-2 font-mono text-[12.5px] font-semibold transition-colors ${
                                trialLocked
                                  ? "border-dashed border-[#D5D1C5] bg-[#FAF9F5] text-[#7C8190] hover:border-emerald-600"
                                  : active
                                  ? "border-emerald-600 bg-emerald-50 text-emerald-800 ring-1 ring-emerald-600"
                                  : "border-[#E4E1D8] bg-[#FAF9F5] text-[#4B4F5C] hover:border-[#111216]"
                              }`}
                            >
                              {trialLocked ? <Lock className="h-3 w-3" /> : null}
                              {cnt}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-2 pt-0 sm:pt-1">
                      <span className="block text-[12px] font-semibold text-[#111216]">
                        Smart Quality Filters
                      </span>
                      <label className="flex cursor-pointer items-center gap-2 text-[12.5px] text-[#111216]">
                        <input
                          type="checkbox"
                          checked={requirePhoneOrEmail}
                          onChange={(e) => setRequirePhoneOrEmail(e.target.checked)}
                          className="h-4 w-4 rounded accent-emerald-600"
                        />
                        Only keep businesses with a phone or email
                      </label>
                      <label className="flex cursor-pointer items-center gap-2 text-[12.5px] text-[#111216]">
                        <input
                          type="checkbox"
                          checked={onlyMissingWebsite}
                          onChange={(e) => setOnlyMissingWebsite(e.target.checked)}
                          className="h-4 w-4 rounded accent-emerald-600"
                        />
                        Only businesses missing a website
                      </label>
                      <label className="flex cursor-pointer items-center gap-2 text-[12.5px] text-[#111216]">
                        <input
                          type="checkbox"
                          checked={deduplicateAcrossRuns}
                          onChange={(e) => setDeduplicateAcrossRuns(e.target.checked)}
                          className="h-4 w-4 rounded accent-emerald-600"
                        />
                        Skip businesses already in Saved Lists
                      </label>
                    </div>
                  </div>

                  <div className="mt-5 grid grid-cols-1 gap-4 border-t border-[#ECE9E0] pt-5 sm:grid-cols-2">
                    <div>
                      <label className="block text-[12px] font-semibold text-[#111216]">
                        Your Name *
                      </label>
                      <input
                        type="text"
                        value={senderName}
                        onChange={(e) => setSenderName(e.target.value)}
                        className="mt-1.5 w-full rounded-xl border border-[#E4E1D8] bg-[#FAF9F5] px-3.5 py-2 text-[13.5px] text-[#111216] outline-none focus:border-emerald-600 focus:bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-semibold text-[#111216]">
                        Your Business / Agency *
                      </label>
                      <input
                        type="text"
                        value={senderCompany}
                        onChange={(e) => setSenderCompany(e.target.value)}
                        className="mt-1.5 w-full rounded-xl border border-[#E4E1D8] bg-[#FAF9F5] px-3.5 py-2 text-[13.5px] text-[#111216] outline-none focus:border-emerald-600 focus:bg-white"
                      />
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* ACTION FOOTER */}
            {!activeRunId ? (
              <div className="mt-7 flex flex-col-reverse items-stretch gap-3 border-t border-[#ECE9E0] pt-5 sm:flex-row sm:items-center sm:justify-between">
                {step > 1 ? (
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg(null);
                      setStep((prev) => (prev - 1) as 1 | 2 | 3);
                    }}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#E4E1D8] bg-white px-4 py-2.5 text-[13px] font-semibold text-[#111216] hover:border-[#111216] sm:w-auto"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Back
                  </button>
                ) : (
                  <span className="text-center text-[12px] text-[#7C8190] sm:text-left">
                    Ready in ~12 seconds · Exportable to Excel &amp; WhatsApp
                  </span>
                )}

                <div className="flex w-full items-center gap-2.5 sm:w-auto">
                  {step < 3 ? (
                    <button
                      type="button"
                      onClick={handleContinueStep}
                      disabled={geoLoading}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#111216] px-5 py-2.5 text-[13.5px] font-bold text-white transition-colors hover:bg-emerald-700 disabled:opacity-60 sm:w-auto"
                    >
                      {geoLoading ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Checking city...
                        </>
                      ) : (
                        <>
                          Next Step
                          <ArrowRight className="h-4 w-4" />
                        </>
                      )}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => launchSearch(user)}
                      disabled={submitting}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-[14px] font-bold text-white shadow-sm transition-colors hover:bg-emerald-700 disabled:opacity-60 sm:w-auto"
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Launching Search...
                        </>
                      ) : (
                        <>
                          <Sparkles className="h-4 w-4" />
                          Find Business Leads Now
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            ) : null}
          </div>
        </section>

        {/* RIGHT SIDEBAR: LIVE OUTPUT & SAMPLE MESSAGE PREVIEW */}
        <aside className="lg:col-span-4">
          <div className="paper-card space-y-5 rounded-2xl p-5 sm:rounded-3xl sm:p-6 lg:sticky lg:top-24">
            <div className="flex items-center justify-between border-b border-[#ECE9E0] pb-3.5">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#111216]">
                Live Sheet Preview
              </span>
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-mono text-[10px] font-bold text-emerald-800">
                AUTO-UPDATES
              </span>
            </div>

            <div className="rounded-2xl border border-[#E4E1D8] bg-[#FAF9F5] p-4">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#7C8190]">
                Target Audience
              </div>
              <div className="mt-1 text-[16px] font-bold text-[#111216]">
                {selectedCategoryLabel}
              </div>
              <div className="mt-1 flex items-center gap-1.5 text-[12.5px] text-[#4B4F5C]">
                <MapPin className="h-3.5 w-3.5 text-emerald-600" />
                <span>
                  {area ? `${area}, ` : ""}
                  {city || "Select city"}, {country} · {radiusKm} km
                </span>
              </div>
              {geoPreview?.valid ? (
                <div className="mt-2 inline-flex items-center gap-1 rounded bg-emerald-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-800">
                  <CheckCircle2 className="h-3 w-3" />
                  Location verified · WhatsApp +{geoPreview.dial_code || "1"}
                </div>
              ) : null}
            </div>

            {/* LIVE PERSONALIZED MESSAGE PREVIEW */}
            <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-4">
              <div className="flex items-center gap-1.5 font-mono text-[10.5px] font-semibold uppercase tracking-wider text-emerald-800">
                <MessageCircle className="h-3.5 w-3.5" />
                Sample WhatsApp Draft Preview
              </div>
              <p className="mt-2 text-[12.5px] leading-relaxed text-[#272A34]">
                &ldquo;{previewPitch}&rdquo;
              </p>
            </div>

            {/* WHAT YOU GET INCLUDED */}
            <div>
              <div className="font-mono text-[10.5px] font-semibold uppercase tracking-wider text-[#7C8190]">
                Included in Every Result
              </div>
              <div className="mt-2.5 grid grid-cols-2 gap-2 text-[11.5px] font-semibold text-[#111216]">
                <span className="flex items-center gap-1.5 rounded-lg border border-[#E4E1D8] bg-[#FAF9F5] px-2.5 py-2">
                  <Phone className="h-3.5 w-3.5 text-emerald-600" />
                  Phones &amp; WA
                </span>
                <span className="flex items-center gap-1.5 rounded-lg border border-[#E4E1D8] bg-[#FAF9F5] px-2.5 py-2">
                  <Mail className="h-3.5 w-3.5 text-blue-600" />
                  Direct Emails
                </span>
                <span className="flex items-center gap-1.5 rounded-lg border border-[#E4E1D8] bg-[#FAF9F5] px-2.5 py-2">
                  <FileSpreadsheet className="h-3.5 w-3.5 text-amber-600" />
                  Excel &amp; CSV
                </span>
                <span className="flex items-center gap-1.5 rounded-lg border border-[#E4E1D8] bg-[#FAF9F5] px-2.5 py-2">
                  <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
                  3-Day Follow-Ups
                </span>
              </div>
            </div>
          </div>
        </aside>
      </div>

      <UpgradeModal
        open={upgradeOpen}
        onClose={() => {
          pendingLaunchRef.current = false;
          setUpgradeOpen(false);
        }}
        user={user}
        reason={
          !user
            ? "Sign up free to claim 25 trial credits and generate this customer list."
            : user.credits_remaining <= 0
            ? "You have used all your lead credits. Buy a credit pack below to keep finding new businesses."
            : undefined
        }
        onUpgraded={(nextUser) => {
          setUser(nextUser);
          setSenderName((prev) =>
            prev === "Alex" && nextUser.name ? nextUser.name : prev
          );
          setSenderCompany((prev) =>
            prev === "Northline Digital" && nextUser.company ? nextUser.company : prev
          );
          if (pendingLaunchRef.current) {
            pendingLaunchRef.current = false;
            setTimeout(() => {
              launchSearch(nextUser);
            }, 100);
          }
        }}
      />
    </div>
  );
}

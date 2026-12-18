"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Coins,
  Compass,
  Loader2,
  Lock,
  MapPin,
  Radar,
  SlidersHorizontal,
  Sparkles,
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
    timing: "~3–5 sec",
    summary: "Pulls verified public business listings, phones, addresses, and websites straight from live directories.",
  },
  {
    id: "balanced_crawl",
    title: "Standard Contact Check",
    timing: "~10–18 sec",
    summary: "Checks business homepages to pull public emails, WhatsApp links, social handles, and booking gaps.",
    recommended: true,
  },
  {
    id: "deep_crawl",
    title: "Deep Owner & Contact Audit",
    timing: "~20–35 sec",
    summary: "Inspects homepages plus contact and about pages to uncover owner names, direct emails, and buying clues.",
  },
];

export function IntakeWorkbench() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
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
  const [targetCount, setTargetCount] = useState<number>(25);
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
      const next = custom.detail ?? getCachedUser();
      setUser(next);
    }
    window.addEventListener("vantage_auth_changed", onAuthChanged);
    return () => window.removeEventListener("vantage_auth_changed", onAuthChanged);
  }, []);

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
    const pKey = searchParams.get("preset");
    if (pKey && QUICK_PRESETS[pKey]) {
      const p = QUICK_PRESETS[pKey];
      setCategory(p.category);
      setCountry(p.country);
      setCity(p.city);
      setArea(p.area);
      setPitchGoal(p.pitch);
      setPitchEditedManually(true);
      return;
    }
    const qCat = searchParams.get("category");
    const qCity = searchParams.get("city");
    const qCountry = searchParams.get("country");
    if (qCat) setCategory(qCat);
    if (qCity) {
      setCity(qCity);
      setArea("");
    }
    if (qCountry) setCountry(qCountry);
  }, [searchParams]);

  useEffect(() => {
    setGeoPreview(null);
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
  }

  function handleSelectCategory(catId: string) {
    setCategory(catId);
    setErrorMsg(null);
    if (!pitchEditedManually) {
      const found = categories.find((c) => c.id === catId);
      if (found) {
        setPitchGoal(found.default_pitch);
      } else if (catId === "custom") {
        setPitchGoal("Custom B2B growth & lead conversion service");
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

  async function handleNextStep() {
    setErrorMsg(null);
    if (step === 1) {
      if (category === "custom" && customKeyword.trim().length < 2) {
        setErrorMsg("Please enter a custom business category or keyword.");
        return;
      }
      if (pitchGoal.trim().length < 5) {
        setErrorMsg("Describe briefly what you are pitching so outreach drafts stay relevant.");
        return;
      }
      setStep(2);
      return;
    }

    if (step === 2) {
      if (country.trim().length < 2 || city.trim().length < 2) {
        setErrorMsg("Country and City are both required.");
        return;
      }
      if (!geoPreview?.valid) {
        const verified = await verifyLocation();
        if (!verified) return;
      }
      setStep(3);
      return;
    }

    if (step === 3) {
      if (!senderName.trim() || !senderCompany.trim()) {
        setErrorMsg("Add your sender name and company name for personalized outreach sign-offs.");
        return;
      }
      setStep(4);
    }
  }

  async function handleStartExtraction() {
    setErrorMsg(null);
    if (!getAuthToken() || !user) {
      setUpgradeOpen(true);
      return;
    }
    if (user.credits_remaining <= 0) {
      setUpgradeOpen(true);
      return;
    }
    setSubmitting(true);
    const payload: CreateRunPayload = {
      category,
      custom_keyword: customKeyword.trim(),
      country: country.trim(),
      city: city.trim(),
      area: area.trim(),
      radius_km: radiusKm,
      target_count: targetCount,
      freshness_mode: freshnessMode,
      require_phone_or_email: requirePhoneOrEmail,
      only_missing_website: onlyMissingWebsite,
      deduplicate_across_runs: deduplicateAcrossRuns,
      pitch_goal: pitchGoal.trim(),
      sender_name: senderName.trim(),
      sender_company: senderCompany.trim(),
    };

    try {
      const { run_id } = await createCrawlRun(payload);
      setActiveRunId(run_id);
      setLiveRun({
        id: run_id,
        status: "running",
        progress_pct: 4,
        current_stage: "Connecting to discovery engine",
        logs: [{ ts: new Date().toISOString(), message: "Brief accepted. Starting pipeline..." }],
      });

      const es = new EventSource(`${getApiBase()}/api/runs/${encodeURIComponent(run_id)}/stream`);
      es.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data) as Partial<CrawlRunSummary>;
          setLiveRun(data);
          if (data.status === "completed") {
            es.close();
            fetchCurrentUser().catch(() => {});
            setTimeout(() => {
              router.push(`/runs/${run_id}`);
            }, 650);
          } else if (data.status === "failed") {
            es.close();
            setSubmitting(false);
            setErrorMsg(data.error_message || "Discovery failed.");
          }
        } catch {
          // ignore
        }
      };
      es.onerror = () => {
        es.close();
        setSubmitting(false);
        router.push(`/runs/${run_id}`);
      };
    } catch (err) {
      setSubmitting(false);
      setErrorMsg(err instanceof Error ? err.message : "Failed to start lead discovery.");
    }
  }

  const selectedCategoryLabel =
    category === "custom"
      ? customKeyword || "Custom Niche"
      : categories.find((c) => c.id === category)?.label || category;

  const stepsMeta = [
    {
      num: 1 as const,
      title: "Niche & Offer",
      value: selectedCategoryLabel,
      done: step > 1,
    },
    {
      num: 2 as const,
      title: "Territory",
      value: city ? `${area ? `${area}, ` : ""}${city}, ${country}` : "Not set",
      done: step > 2,
    },
    {
      num: 3 as const,
      title: "Freshness & Rules",
      value: `${targetCount} leads · ${
        freshnessMode === "fast_directory"
          ? "Fast Scan"
          : freshnessMode === "deep_crawl"
          ? "Deep Audit"
          : "Balanced"
      }`,
      done: step > 3,
    },
    {
      num: 4 as const,
      title: "Extract & Sheet",
      value: activeRunId ? `Run #${activeRunId}` : "Ready to launch",
      done: liveRun?.status === "completed",
    },
  ];

  return (
    <div className="mx-auto max-w-[1320px] px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-[#E4E1D8] pb-6">
        <div>
          <div className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-emerald-700">
            <Radar className="h-3.5 w-3.5" />
            Lead Studio · Step {step} of 4
          </div>
          <h1 className="mt-1.5 text-[28px] font-extrabold tracking-[-0.03em] text-[#111216] sm:text-[34px]">
            Configure your live prospecting sweep.
          </h1>
          <p className="mt-1 max-w-2xl text-[14px] text-[#4B4F5C]">
            Answer 4 quick qualification prompts, verify the exact territory, and generate an exportable lead spreadsheet with WhatsApp &amp; Email drafts.
          </p>
        </div>

        {!activeRunId ? (
          <div className="flex flex-col items-start gap-1.5 sm:items-end">
            <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#7C8190]">
              <Zap className="h-3 w-3 text-amber-600" />
              1-Click Presets
            </span>
            <div className="flex flex-wrap gap-1.5">
              {Object.entries(QUICK_PRESETS).map(([key, p]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => applyPreset(key)}
                  className="rounded-lg border border-[#E4E1D8] bg-white px-2.5 py-1 text-[11.5px] font-semibold text-[#4B4F5C] transition-colors hover:border-emerald-600 hover:text-emerald-700"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </div>

      {authReady && !user ? (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-200 bg-emerald-50/75 px-5 py-4">
          <div>
            <div className="text-[14px] font-bold text-[#111216]">
              Create a free account to launch searches &amp; unlock 25 Free Trial credits
            </div>
            <p className="mt-0.5 text-[12.5px] text-[#4B4F5C]">
              Preview your setup below first — sign up in 10 seconds when ready (no credit card required).
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <Link
              href="/login?next=/workspace"
              className="rounded-xl border border-[#E4E1D8] bg-white px-4 py-2 text-[12.5px] font-semibold text-[#111216] hover:border-[#111216]"
            >
              Log In
            </Link>
            <Link
              href="/register?next=/workspace"
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-[12.5px] font-bold text-white hover:bg-emerald-700"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Create Free Account
            </Link>
          </div>
        </div>
      ) : authReady && user ? (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E4E1D8] bg-white px-5 py-3.5">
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
                · First 5 leads unlocked per list, extra matches shown blurred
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

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <aside className="lg:col-span-4">
          <div className="paper-card sticky top-24 rounded-2xl p-5">
            <div className="flex items-center justify-between border-b border-[#ECE9E0] pb-3">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#111216]">
                Qualification Ledger
              </span>
              <span className="font-mono text-[11px] font-bold tabular-nums text-emerald-700">
                {Math.round((step / 4) * 100)}%
              </span>
            </div>

            <ol className="mt-4 space-y-2.5">
              {stepsMeta.map((s) => {
                const isActive = step === s.num;
                const canJump = !activeRunId && s.num <= step;
                return (
                  <li key={s.num}>
                    <button
                      type="button"
                      disabled={!canJump}
                      onClick={() => canJump && setStep(s.num)}
                      className={`w-full rounded-xl border px-3.5 py-3 text-left transition-all ${
                        isActive
                          ? "border-emerald-600 bg-emerald-50/70"
                          : s.done
                          ? "border-[#E4E1D8] bg-white hover:border-[#111216]"
                          : "border-transparent opacity-55"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 text-[13px] font-semibold text-[#111216]">
                        <span
                          className={`flex h-5 w-5 items-center justify-center rounded-full font-mono text-[10px] ${
                            s.done
                              ? "bg-emerald-600 text-white"
                              : isActive
                              ? "bg-[#111216] text-white"
                              : "border border-[#D5D1C5] text-[#7C8190]"
                          }`}
                        >
                          {s.done ? <Check className="h-3 w-3" /> : s.num}
                        </span>
                        {s.title}
                      </div>
                      <p className="mt-1 truncate pl-7 font-mono text-[11px] text-[#4B4F5C]">
                        {s.value}
                      </p>
                    </button>
                  </li>
                );
              })}
            </ol>

            {geoPreview?.valid ? (
              <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5">
                <div className="flex items-center gap-1.5 text-[12px] font-semibold text-emerald-800">
                  <CheckCircle2 className="h-4 w-4" />
                  Territory Verified
                </div>
                <p className="mt-1 text-[12px] leading-snug text-[#111216]">
                  {geoPreview.display_name}
                </p>
                <div className="mt-2 flex items-center gap-3 font-mono text-[10.5px] text-emerald-800">
                  <span>
                    {geoPreview.lat.toFixed(3)}, {geoPreview.lon.toFixed(3)}
                  </span>
                  {geoPreview.dial_code ? <span>WhatsApp +{geoPreview.dial_code}</span> : null}
                </div>
              </div>
            ) : null}
          </div>
        </aside>

        <section className="lg:col-span-8">
          <div className="paper-card rounded-2xl p-6 sm:p-8">
            {errorMsg ? (
              <div className="mb-6 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] text-rose-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <span>{errorMsg}</span>
              </div>
            ) : null}

            <AnimatePresence mode="wait">
              {step === 1 ? (
                <motion.div
                  key="step1"
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -10 }}
                  transition={{ duration: 0.2 }}
                >
                  <div className="mb-5">
                    <h2 className="text-[21px] font-bold tracking-[-0.02em] text-[#111216]">
                      1. Which niche or industry are you targeting?
                    </h2>
                    <p className="mt-1 text-[13.5px] text-[#4B4F5C]">
                      Select an industry vertical or enter a custom business keyword. Every outreach draft adapts to your pitch.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {categories.map((cat) => {
                      const selected = category === cat.id;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => handleSelectCategory(cat.id)}
                          className={`rounded-xl border p-3.5 text-left transition-all ${
                            selected
                              ? "border-emerald-600 bg-emerald-50/70 ring-1 ring-emerald-600"
                              : "border-[#E4E1D8] bg-[#FAF9F5] hover:border-[#111216] hover:bg-white"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[13.5px] font-semibold text-[#111216]">
                              {cat.label}
                            </span>
                            {selected ? (
                              <span className="h-2 w-2 rounded-full bg-emerald-600" />
                            ) : null}
                          </div>
                          <p className="mt-1 text-[12px] leading-snug text-[#4B4F5C]">
                            {cat.description}
                          </p>
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      onClick={() => handleSelectCategory("custom")}
                      className={`rounded-xl border p-3.5 text-left transition-all sm:col-span-2 ${
                        category === "custom"
                          ? "border-emerald-600 bg-emerald-50/70 ring-1 ring-emerald-600"
                          : "border-dashed border-[#C9C5B9] bg-[#FAF9F5] hover:border-[#111216]"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[13.5px] font-semibold text-[#111216]">
                          Custom Niche / Keyword
                        </span>
                        <span className="font-mono text-[10.5px] font-semibold uppercase text-blue-700">
                          Flexible Query
                        </span>
                      </div>
                      <p className="mt-1 text-[12px] text-[#4B4F5C]">
                        Target anything else — e.g. Pet Grooming, Solar Installers, Wedding Venues, Coworking, Pharmacy.
                      </p>
                    </button>
                  </div>

                  {category === "custom" ? (
                    <div className="mt-4">
                      <label className="block text-[12px] font-semibold text-[#111216]">
                        Custom Business Keyword *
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
                    <label className="block text-[13px] font-semibold text-[#111216]">
                      What are you pitching to these businesses? *
                    </label>
                    <p className="mt-0.5 text-[12px] text-[#4B4F5C]">
                      Drives personalized Email body, WhatsApp opener, and &ldquo;How to Approach&rdquo; strategy for every lead.
                    </p>
                    <input
                      type="text"
                      value={pitchGoal}
                      onChange={(e) => {
                        setPitchGoal(e.target.value);
                        setPitchEditedManually(true);
                      }}
                      placeholder="e.g. Mobile-first website redesign & local SEO package"
                      className="mt-2 w-full rounded-xl border border-[#E4E1D8] bg-[#FAF9F5] px-3.5 py-2.5 text-[14px] text-[#111216] outline-none focus:border-emerald-600 focus:bg-white"
                    />
                  </div>
                </motion.div>
              ) : null}

              {step === 2 ? (
                <motion.div
                  key="step2"
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -10 }}
                  transition={{ duration: 0.2 }}
                >
                  <div className="mb-5">
                    <h2 className="text-[21px] font-bold tracking-[-0.02em] text-[#111216]">
                      2. Where should we discover leads?
                    </h2>
                    <p className="mt-1 text-[13.5px] text-[#4B4F5C]">
                      Specify country, city, and optionally an area or street. We validate exact coordinates before running.
                    </p>
                  </div>

                  <div>
                    <span className="text-[12px] font-semibold text-[#111216]">Country *</span>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {COUNTRY_QUICK_PICKS.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setCountry(c)}
                          className={`rounded-lg border px-2.5 py-1 text-[12px] font-medium transition-colors ${
                            country.toLowerCase() === c.toLowerCase()
                              ? "border-emerald-600 bg-emerald-600 text-white font-semibold"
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
                        Area / Neighborhood{" "}
                        <span className="font-normal text-[#7C8190]">(Optional)</span>
                      </label>
                      <input
                        type="text"
                        value={area}
                        onChange={(e) => setArea(e.target.value)}
                        placeholder="e.g. Indiranagar, Soho, South Congress"
                        className="mt-1.5 w-full rounded-xl border border-[#E4E1D8] bg-[#FAF9F5] px-3.5 py-2.5 text-[14px] text-[#111216] outline-none focus:border-emerald-600 focus:bg-white"
                      />
                    </div>
                  </div>

                  <div className="mt-5">
                    <div className="flex items-center justify-between">
                      <span className="text-[12px] font-semibold text-[#111216]">
                        Search Radius around Center
                      </span>
                      <span className="font-mono text-[12px] font-bold text-emerald-700">
                        {radiusKm} km
                      </span>
                    </div>
                    <div className="mt-2 grid grid-cols-4 gap-2">
                      {[2, 5, 10, 20].map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setRadiusKm(r)}
                          className={`rounded-xl border py-2 font-mono text-[12.5px] font-semibold transition-colors ${
                            radiusKm === r
                              ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                              : "border-[#E4E1D8] bg-[#FAF9F5] text-[#4B4F5C] hover:border-[#111216]"
                          }`}
                        >
                          {r} km
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E4E1D8] bg-[#FAF9F5] p-4">
                    <div className="flex items-start gap-2.5">
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                      <div>
                        <p className="text-[13px] font-semibold text-[#111216]">
                          {geoPreview?.valid
                            ? "Location verified and locked"
                            : "Verify territory coordinates before running"}
                        </p>
                        <p className="text-[12px] text-[#4B4F5C]">
                          {geoPreview?.valid
                            ? geoPreview.display_name
                            : "Confirms valid city/area and detects international WhatsApp dialing code."}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={verifyLocation}
                      disabled={geoLoading}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#111216] bg-white px-3 py-1.5 text-[12.5px] font-semibold text-[#111216] hover:bg-[#111216] hover:text-white disabled:opacity-50"
                    >
                      {geoLoading ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          Verifying...
                        </>
                      ) : (
                        <>
                          <Compass className="h-3.5 w-3.5" />
                          {geoPreview?.valid ? "Re-verify" : "Verify Location"}
                        </>
                      )}
                    </button>
                  </div>
                </motion.div>
              ) : null}

              {step === 3 ? (
                <motion.div
                  key="step3"
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -10 }}
                  transition={{ duration: 0.2 }}
                >
                  <div className="mb-5">
                    <h2 className="text-[21px] font-bold tracking-[-0.02em] text-[#111216]">
                      3. Data freshness, lead filters &amp; sender identity
                    </h2>
                    <p className="mt-1 text-[13.5px] text-[#4B4F5C]">
                      Choose discovery depth and set strict qualification gates.
                    </p>
                  </div>

                  <div className="space-y-2.5">
                    {FRESHNESS_MODES.map((m) => {
                      const active = freshnessMode === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setFreshnessMode(m.id)}
                          className={`w-full rounded-xl border p-4 text-left transition-all ${
                            active
                              ? "border-emerald-600 bg-emerald-50/70 ring-1 ring-emerald-600"
                              : "border-[#E4E1D8] bg-[#FAF9F5] hover:border-[#111216]"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="text-[14px] font-semibold text-[#111216]">
                                {m.title}
                              </span>
                              {m.recommended ? (
                                <span className="rounded bg-emerald-600 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                                  RECOMMENDED
                                </span>
                              ) : null}
                            </div>
                            <span className="font-mono text-[11px] text-[#4B4F5C]">{m.timing}</span>
                          </div>
                          <p className="mt-1 text-[12.5px] text-[#4B4F5C]">{m.summary}</p>
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <span className="text-[12px] font-semibold text-[#111216]">
                        Target Batch Size
                      </span>
                      <div className="mt-2 grid grid-cols-4 gap-2">
                        {[15, 25, 40, 60].map((cnt) => (
                          <button
                            key={cnt}
                            type="button"
                            onClick={() => setTargetCount(cnt)}
                            className={`rounded-xl border py-2 font-mono text-[12.5px] font-semibold transition-colors ${
                              targetCount === cnt
                                ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                                : "border-[#E4E1D8] bg-[#FAF9F5] text-[#4B4F5C] hover:border-[#111216]"
                            }`}
                          >
                            {cnt}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-2.5 pt-0 sm:pt-6">
                      <label className="flex cursor-pointer items-center gap-2.5 text-[12.5px] font-medium text-[#111216]">
                        <input
                          type="checkbox"
                          checked={requirePhoneOrEmail}
                          onChange={(e) => setRequirePhoneOrEmail(e.target.checked)}
                          className="h-4 w-4 rounded accent-emerald-600"
                        />
                        Require Phone or Email (skip unreachable)
                      </label>
                      <label className="flex cursor-pointer items-center gap-2.5 text-[12.5px] font-medium text-[#111216]">
                        <input
                          type="checkbox"
                          checked={onlyMissingWebsite}
                          onChange={(e) => setOnlyMissingWebsite(e.target.checked)}
                          className="h-4 w-4 rounded accent-emerald-600"
                        />
                        Only businesses missing a website
                      </label>
                      <label className="flex cursor-pointer items-center gap-2.5 text-[12.5px] font-medium text-[#111216]">
                        <input
                          type="checkbox"
                          checked={deduplicateAcrossRuns}
                          onChange={(e) => setDeduplicateAcrossRuns(e.target.checked)}
                          className="h-4 w-4 rounded accent-emerald-600"
                        />
                        Skip businesses found in past campaigns
                      </label>
                    </div>
                  </div>

                  <div className="mt-6 grid grid-cols-1 gap-4 border-t border-[#ECE9E0] pt-5 sm:grid-cols-2">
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
                        Your Company / Agency *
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
              ) : null}

              {step === 4 ? (
                <motion.div
                  key="step4"
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -10 }}
                  transition={{ duration: 0.2 }}
                >
                  <div className="mb-5">
                    <h2 className="text-[21px] font-bold tracking-[-0.02em] text-[#111216]">
                      {activeRunId
                        ? "Extracting & enriching live leads..."
                        : "4. Review validated brief & generate leads"}
                    </h2>
                    <p className="mt-1 text-[13.5px] text-[#4B4F5C]">
                      {activeRunId
                        ? "Vantage is scanning live directories and generating personalized WhatsApp & Email outreach scripts."
                        : "Everything is validated. Launch to build your interactive sheet and Excel/CSV exports."}
                    </p>
                  </div>

                  {!activeRunId ? (
                    <div className="rounded-xl border border-[#E4E1D8] bg-[#FAF9F5] p-5">
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                          <span className="font-mono text-[10.5px] uppercase text-[#7C8190]">
                            Target Niche
                          </span>
                          <p className="mt-0.5 text-[14px] font-semibold text-[#111216]">
                            {selectedCategoryLabel}
                          </p>
                        </div>
                        <div>
                          <span className="font-mono text-[10.5px] uppercase text-[#7C8190]">
                            Verified Location
                          </span>
                          <p className="mt-0.5 text-[14px] font-semibold text-[#111216]">
                            {area ? `${area}, ` : ""}
                            {city}, {country} ({radiusKm} km)
                          </p>
                        </div>
                        <div>
                          <span className="font-mono text-[10.5px] uppercase text-[#7C8190]">
                            Search Depth &amp; Volume
                          </span>
                          <p className="mt-0.5 text-[14px] font-semibold text-[#111216]">
                            Up to {targetCount} leads ·{" "}
                            {freshnessMode === "fast_directory"
                              ? "Quick Listing Lookup"
                              : freshnessMode === "deep_crawl"
                              ? "Deep Owner & Contact Audit"
                              : "Standard Contact Check"}
                          </p>
                        </div>
                        <div>
                          <span className="font-mono text-[10.5px] uppercase text-[#7C8190]">
                            Sender &amp; Offer
                          </span>
                          <p className="mt-0.5 text-[14px] font-semibold text-[#111216]">
                            {senderName} ({senderCompany})
                          </p>
                          <p className="text-[12px] text-[#4B4F5C]">{pitchGoal}</p>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="rounded-xl border border-[#E4E1D8] bg-[#FAF9F5] p-5">
                        <div className="flex items-center justify-between text-[13px]">
                          <span className="flex items-center gap-2 font-semibold text-[#111216]">
                            {liveRun?.status === "completed" ? (
                              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                            ) : (
                              <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />
                            )}
                            {liveRun?.current_stage || "Running discovery..."}
                          </span>
                          <span className="font-mono font-bold text-emerald-700">
                            {liveRun?.progress_pct ?? 5}%
                          </span>
                        </div>
                        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#E4E1D8]">
                          <div
                            className="h-full rounded-full bg-emerald-600 transition-all duration-300"
                            style={{ width: `${liveRun?.progress_pct ?? 5}%` }}
                          />
                        </div>
                      </div>

                      <div className="rounded-xl border border-[#E4E1D8] bg-[#111216] p-4 font-mono text-[12px] text-[#E5E7EB]">
                        <div className="mb-2 flex items-center justify-between border-b border-white/10 pb-2 text-[10.5px] uppercase tracking-wider text-[#9CA3AF]">
                          <span>Live Discovery Telemetry</span>
                          <span>Run #{activeRunId}</span>
                        </div>
                        <div className="max-h-56 space-y-1.5 overflow-y-auto">
                          {(liveRun?.logs || []).map((entry, idx) => (
                            <div key={idx} className="flex gap-2.5 leading-relaxed">
                              <span className="shrink-0 text-[#9CA3AF]">
                                {new Date(entry.ts).toLocaleTimeString([], {
                                  hour12: false,
                                  hour: "2-digit",
                                  minute: "2-digit",
                                  second: "2-digit",
                                })}
                              </span>
                              <span className="text-emerald-300">{entry.message}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </motion.div>
              ) : null}
            </AnimatePresence>

            <div className="mt-8 flex items-center justify-between border-t border-[#ECE9E0] pt-5">
              {step > 1 && !activeRunId ? (
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setStep((prev) => (prev - 1) as 1 | 2 | 3 | 4);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E1D8] bg-white px-4 py-2 text-[13px] font-semibold text-[#111216] hover:border-[#111216]"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back
                </button>
              ) : (
                <div className="flex items-center gap-2 text-[12px] text-[#7C8190]">
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span>Verified live against public business sources</span>
                </div>
              )}

              {step < 4 ? (
                <button
                  type="button"
                  onClick={handleNextStep}
                  disabled={geoLoading}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#111216] px-5 py-2.5 text-[13.5px] font-bold text-white transition-colors hover:bg-[#272A34] disabled:opacity-60"
                >
                  {geoLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Verifying Territory...
                    </>
                  ) : (
                    <>
                      Continue
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              ) : !activeRunId ? (
                <button
                  type="button"
                  onClick={handleStartExtraction}
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-[13.5px] font-bold text-white shadow-sm transition-colors hover:bg-emerald-700 disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Starting...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      Generate Lead Sheet
                    </>
                  )}
                </button>
              ) : null}
            </div>
          </div>
        </section>
      </div>

      <UpgradeModal
        open={upgradeOpen}
        onClose={() => setUpgradeOpen(false)}
        user={user}
        reason={
          !user
            ? "Sign up free to claim 25 trial credits and generate your lead list."
            : user.credits_remaining <= 0
            ? "You ran out of lead credits — activate a plan below (no card required in beta) to keep going."
            : undefined
        }
        onUpgraded={(nextUser) => setUser(nextUser)}
      />
    </div>
  );
}

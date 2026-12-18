"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, ChevronDown, Loader2, Lock, Search } from "lucide-react";
import {
  createCrawlRun,
  fetchCategories,
  fetchCurrentUser,
  getApiBase,
  getAuthToken,
  getCachedUser,
  previewGeocode,
} from "@/lib/api";
import {
  BUSINESS_TYPES,
  CHECK_LEVELS,
  COUNTRIES,
  LEAD_COUNTS,
  OFFER_IDEAS,
  PRESETS,
  RADIUS_KM,
  guessCountry,
  loadSavedSearch,
  resolveBusiness,
  saveSearch,
} from "@/lib/searchOptions";
import type { CategoryOption, CrawlRunSummary, FreshnessMode, GeocodePreviewResponse, UserAccount } from "@/lib/types";
import { SamplePanel } from "./SamplePanel";
import { SearchProgress } from "./SearchProgress";
import { UpgradeModal } from "./UpgradeModal";

// 16px on phones: iOS zooms the page when a focused field is smaller.
const FIELD =
  "min-h-12 w-full rounded-xl border border-[#D5D1C5] bg-white px-3.5 text-[16px] text-[#111216] outline-none placeholder:text-[#6A6F7E] focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 aria-[invalid=true]:border-rose-500 sm:text-[15px]";
const LABEL = "block text-[15px] font-bold text-[#111216]";
const SMALL_LABEL = "block text-[14px] font-semibold text-[#111216]";
const CHIP = "min-h-10 rounded-full border px-3.5 text-[14px] font-medium transition-colors";
const CHIP_ON = "border-emerald-600 bg-emerald-50 text-emerald-900";
const CHIP_OFF = "border-[#D5D1C5] bg-white text-[#272A34] hover:border-[#111216]";

const FALLBACK_OFFER = "a website that brings in more local customers";
// Names the sign-up form fills in when left empty: not something to sign a message with.
const PLACEHOLDER_NAMES = ["Business Owner", "Independent"];

type Field = "business" | "city" | "offer";

function maxLeads(user: UserAccount | null): number {
  if (!user) return 10;
  return user.plan === "free_trial" ? 20 : 60;
}

export function IntakeWorkbench() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [business, setBusiness] = useState("");
  const [city, setCity] = useState("");
  const [country, setCountry] = useState("United States");
  const [area, setArea] = useState("");
  const [count, setCount] = useState(20);
  const [offer, setOffer] = useState("");
  const [senderName, setSenderName] = useState("");
  const [senderCompany, setSenderCompany] = useState("");
  const [radiusKm, setRadiusKm] = useState(5);
  const [level, setLevel] = useState<FreshnessMode>("balanced_crawl");
  const [needContact, setNeedContact] = useState(true);
  const [noWebsite, setNoWebsite] = useState(false);
  const [skipSaved, setSkipSaved] = useState(true);
  const [showAllTypes, setShowAllTypes] = useState(false);

  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [geo, setGeo] = useState<{ key: string; res: GeocodePreviewResponse } | null>(null);
  const [user, setUser] = useState<UserAccount | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [error, setError] = useState<{ text: string; field?: Field } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [running, setRunning] = useState(false);
  const [liveRun, setLiveRun] = useState<Partial<CrawlRunSummary> | null>(null);
  const [upgradeOpen, setUpgradeOpen] = useState(false);

  const pendingLaunch = useRef(false);
  const businessRef = useRef<HTMLInputElement>(null);
  const cityRef = useRef<HTMLInputElement>(null);
  const offerRef = useRef<HTMLInputElement>(null);

  const { category, keyword } = resolveBusiness(business);
  const businessLabel = business.trim() || "businesses";
  const defaultOffer = categories.find((c) => c.id === category)?.default_pitch || FALLBACK_OFFER;
  const geoKey = [country, city, area].map((x) => x.trim().toLowerCase()).join("|");
  const place = geo?.key === geoKey ? geo.res : null;
  const visibleTypes = showAllTypes ? BUSINESS_TYPES : BUSINESS_TYPES.slice(0, 6);

  const maxCount = maxLeads(user);
  const effectiveCount = Math.min(count, maxCount, user ? Math.max(1, user.credits_remaining) : 10);

  useEffect(() => {
    fetchCategories().then(setCategories).catch(() => {});
  }, []);

  // Start from the link that was opened, else from the last search on this device.
  useEffect(() => {
    const saved = loadSavedSearch();
    const typeId = searchParams.get("category");
    const link = PRESETS[searchParams.get("preset") || ""] ?? {
      business: searchParams.get("q") || BUSINESS_TYPES.find((t) => t.id === typeId)?.label || "",
      city: searchParams.get("city") || "",
      country: searchParams.get("country") || "",
      area: searchParams.get("area") || "",
    };
    const start = link.business || link.city ? link : saved;
    setBusiness(start.business || "");
    setCity(start.city || "");
    setCountry(start.country || saved.country || guessCountry());
    setArea(start.area || "");
    setOffer(saved.offer || "");
    setSenderName((v) => v || saved.senderName || "");
    setSenderCompany((v) => v || saved.senderCompany || "");
    const radius = Number(searchParams.get("radius"));
    if (RADIUS_KM.includes(radius)) setRadiusKm(radius);
  }, [searchParams]);

  useEffect(() => {
    function apply(u: UserAccount | null) {
      setUser(u);
      if (!u) return;
      const real = (v: string) => (PLACEHOLDER_NAMES.includes(v) ? "" : v);
      setSenderName((v) => v || real(u.name || ""));
      setSenderCompany((v) => v || real(u.company || ""));
    }
    apply(getCachedUser());
    fetchCurrentUser()
      .then(apply)
      .finally(() => setAuthReady(true));
    const onAuth = (e: Event) => apply((e as CustomEvent<UserAccount | null>).detail ?? getCachedUser());
    window.addEventListener("vantage_auth_changed", onAuth);
    return () => window.removeEventListener("vantage_auth_changed", onAuth);
  }, []);

  // Confirm the city while the user fills in the rest.
  useEffect(() => {
    if (city.trim().length < 2) return;
    let active = true;
    const timer = setTimeout(() => {
      previewGeocode({ country: country.trim(), city: city.trim(), area: area.trim() })
        .then((res) => {
          if (active) setGeo({ key: geoKey, res });
        })
        .catch(() => {});
    }, 600);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [geoKey, country, city, area]);

  function fail(text: string, field: Field) {
    setError({ text, field });
    ({ business: businessRef, city: cityRef, offer: offerRef })[field].current?.focus();
  }

  async function launch(account: UserAccount | null = user) {
    setError(null);
    if (business.trim().length < 2) return fail("Type a kind of business, for example “dentists”.", "business");
    if (city.trim().length < 2) return fail("Type the city to search in.", "city");
    if (offer.trim() && offer.trim().length < 3) return fail("Describe your offer in a few more words.", "offer");

    const payer = getAuthToken() ? account : null;
    if (payer && payer.credits_remaining <= 0) {
      setUpgradeOpen(true);
      return;
    }

    setSubmitting(true);
    try {
      // Check the city first: a typing mistake must not use up the free search.
      const found = place ?? (await previewGeocode({ country: country.trim(), city: city.trim(), area: area.trim() }));
      setGeo({ key: geoKey, res: found });
      if (!found.valid) {
        setSubmitting(false);
        return fail(found.message || `We could not find ${city.trim()} in ${country}. Check the spelling.`, "city");
      }

      const { run_id } = await createCrawlRun({
        category,
        custom_keyword: keyword,
        country: country.trim(),
        city: city.trim(),
        area: area.trim(),
        radius_km: radiusKm,
        // The API takes 5 or more and lowers it to the credits left.
        target_count: Math.max(5, Math.min(count, maxLeads(payer), payer ? payer.credits_remaining : 10)),
        freshness_mode: level,
        require_phone_or_email: needContact,
        only_missing_website: noWebsite,
        deduplicate_across_runs: skipSaved,
        pitch_goal: offer.trim() || defaultOffer,
        sender_name: senderName.trim() || "[Your name]",
        sender_company: senderCompany.trim() || "[Your business]",
      });
      saveSearch({ business, city, country, area, offer, senderName, senderCompany });
      setLiveRun({ id: run_id, status: "running", progress_pct: 6 });
      setRunning(true);
      window.scrollTo({ top: 0 });
      follow(run_id);
    } catch (err) {
      setSubmitting(false);
      const text = err instanceof Error ? err.message : "The search could not start. Please try again.";
      const lower = text.toLowerCase();
      if (lower.includes("free guest search")) {
        // The free try is used: after sign-up the same search starts by itself.
        pendingLaunch.current = true;
        setUpgradeOpen(true);
      } else if (lower.includes("credit") || lower.includes("sign in")) {
        setUpgradeOpen(true);
      }
      setError({ text });
    }
  }

  function follow(runId: string) {
    const token = getAuthToken();
    const es = new EventSource(
      `${getApiBase()}/api/runs/${encodeURIComponent(runId)}/stream${token ? `?token=${encodeURIComponent(token)}` : ""}`,
    );
    es.onmessage = (event) => {
      let data: Partial<CrawlRunSummary>;
      try {
        data = JSON.parse(event.data) as Partial<CrawlRunSummary>;
      } catch {
        return;
      }
      setLiveRun(data);
      if (data.status === "completed") {
        es.close();
        fetchCurrentUser().catch(() => {});
        setTimeout(() => router.push(`/runs/${runId}`), 500);
      } else if (data.status === "failed") {
        es.close();
        setRunning(false);
        setSubmitting(false);
        setError({ text: data.error_message || "The search could not finish. Please try again." });
      }
    };
    es.onerror = () => {
      // Connection dropped (common on phones). The list page keeps checking.
      es.close();
      setTimeout(() => router.push(`/runs/${runId}`), 800);
    };
  }

  const idea = (offer.trim() || defaultOffer).replace(/\.$/, "");
  const message = `Hi Juniper Table team, ${senderName.trim() || "[Your name]"} from ${
    senderCompany.trim() || "[Your business]"
  } here. I was looking at Juniper Table in ${city.trim() || "your city"} and wanted to share a quick idea: ${idea}. Open to a 60-second look?`;

  if (running) {
    return (
      <div className="mx-auto max-w-[1180px] px-4 py-8 sm:px-6 sm:py-14">
        <SearchProgress run={liveRun} title={`Finding ${businessLabel} in ${city.trim()}`} saved={Boolean(user)} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1180px] px-4 py-6 sm:px-6 sm:py-10">
      <h1 className="text-[27px] font-extrabold leading-tight tracking-[-0.03em] text-[#111216] sm:text-[36px]">
        Find your next customers
      </h1>
      <p className="mt-1.5 max-w-xl text-[15px] text-[#4B4F5C] sm:text-[16px]">
        Choose who and where. You get their contact details and a message ready to send.
      </p>

      <div className="mt-5 grid grid-cols-1 items-start gap-6 sm:mt-7 lg:grid-cols-[minmax(0,1fr)_360px]">
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            launch();
          }}
          onChange={() => setError(null)}
          className="paper-card rounded-2xl"
        >
          <div className="space-y-6 p-4 sm:p-7">
            <div>
              <label htmlFor="business" className={LABEL}>
                Who do you want to reach?
              </label>
              <input
                id="business"
                ref={businessRef}
                value={business}
                onChange={(e) => setBusiness(e.target.value)}
                placeholder="Any business type, e.g. plumbers"
                maxLength={80}
                autoComplete="off"
                aria-invalid={error?.field === "business"}
                className={`${FIELD} mt-2`}
              />
              <div className="mt-2.5 flex flex-wrap gap-2">
                {visibleTypes.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    aria-pressed={category === t.id}
                    onClick={() => {
                      setBusiness(t.label);
                      setError(null);
                    }}
                    className={`${CHIP} ${category === t.id ? CHIP_ON : CHIP_OFF}`}
                  >
                    {t.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setShowAllTypes((v) => !v)}
                  className="min-h-10 px-2 text-[14px] font-semibold text-emerald-800 underline-offset-4 hover:underline"
                >
                  {showAllTypes ? "Show fewer" : "More types"}
                </button>
              </div>
            </div>

            <div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="city" className={LABEL}>
                    City
                  </label>
                  <input
                    id="city"
                    ref={cityRef}
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="e.g. Pune"
                    maxLength={100}
                    autoComplete="off"
                    autoCapitalize="words"
                    aria-invalid={error?.field === "city" || place?.valid === false}
                    aria-describedby="city-status"
                    className={`${FIELD} mt-2`}
                  />
                </div>
                <div>
                  <label htmlFor="country" className={LABEL}>
                    Country
                  </label>
                  <select
                    id="country"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className={`${FIELD} mt-2 truncate`}
                  >
                    {COUNTRIES.includes(country) ? null : <option value={country}>{country}</option>}
                    {COUNTRIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <p id="city-status" className="-mb-3 mt-2 flex min-h-5 items-start gap-1.5 text-[13.5px]" aria-live="polite">
                {city.trim().length < 2 ? null : !place ? (
                  <span className="text-[#4B4F5C]">Checking the city…</span>
                ) : place.valid ? (
                  <>
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <span className="text-[#4B4F5C]">{place.display_name}</span>
                  </>
                ) : (
                  <span className="text-rose-700">{place.message}</span>
                )}
              </p>
            </div>

            <fieldset>
              <legend className={LABEL}>How many businesses?</legend>
              <div className="mt-2 grid grid-cols-4 gap-2">
                {LEAD_COUNTS.map((n) => {
                  const locked = authReady && n > maxCount;
                  const on = Math.min(count, maxCount) === n;
                  return (
                    <button
                      key={n}
                      type="button"
                      aria-pressed={on}
                      aria-label={
                        locked ? `${n} businesses, needs ${user ? "a credit pack" : "an account"}` : `${n} businesses`
                      }
                      onClick={() => (locked ? setUpgradeOpen(true) : setCount(n))}
                      className={`flex min-h-12 items-center justify-center gap-1.5 rounded-xl border text-[16px] font-semibold tabular-nums ${
                        on ? CHIP_ON : locked ? "border-dashed border-[#D5D1C5] text-[#6A6F7E]" : CHIP_OFF
                      }`}
                    >
                      {locked ? <Lock className="h-3.5 w-3.5" /> : null}
                      {n}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <div>
              <label htmlFor="offer" className={LABEL}>
                What do you offer them? <span className="font-normal text-[#4B4F5C]">(optional)</span>
              </label>
              <input
                id="offer"
                ref={offerRef}
                value={offer}
                onChange={(e) => setOffer(e.target.value)}
                placeholder="e.g. Website design"
                maxLength={240}
                aria-invalid={error?.field === "offer"}
                className={`${FIELD} mt-2`}
              />
              <div className="mt-2.5 flex flex-wrap gap-2">
                {OFFER_IDEAS.map((text) => (
                  <button
                    key={text}
                    type="button"
                    aria-pressed={offer === text}
                    onClick={() => setOffer(offer === text ? "" : text)}
                    className={`${CHIP} ${offer === text ? CHIP_ON : CHIP_OFF}`}
                  >
                    {text}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-[13.5px] text-[#4B4F5C]">We write the WhatsApp and email messages around this.</p>
            </div>

            <details className="group rounded-xl border border-[#E4E1D8]">
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 text-[15px] font-semibold text-[#111216] [&::-webkit-details-marker]:hidden">
                <span>More options</span>
                <ChevronDown className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180" />
              </summary>
              <div className="space-y-6 border-t border-[#ECE9E0] p-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="sender-name" className={SMALL_LABEL}>
                      Your name
                    </label>
                    <input
                      id="sender-name"
                      value={senderName}
                      onChange={(e) => setSenderName(e.target.value)}
                      maxLength={80}
                      autoComplete="name"
                      placeholder="Signs your messages"
                      className={`${FIELD} mt-1.5`}
                    />
                  </div>
                  <div>
                    <label htmlFor="sender-company" className={SMALL_LABEL}>
                      Your business
                    </label>
                    <input
                      id="sender-company"
                      value={senderCompany}
                      onChange={(e) => setSenderCompany(e.target.value)}
                      maxLength={100}
                      autoComplete="organization"
                      placeholder="Your business name"
                      className={`${FIELD} mt-1.5`}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="area" className={SMALL_LABEL}>
                    Area in the city
                  </label>
                  <input
                    id="area"
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    maxLength={120}
                    placeholder="e.g. Koregaon Park"
                    autoComplete="off"
                    className={`${FIELD} mt-1.5`}
                  />
                </div>

                <fieldset>
                  <legend className={SMALL_LABEL}>Search within</legend>
                  <div className="mt-1.5 grid grid-cols-4 gap-2">
                    {RADIUS_KM.map((km) => (
                      <button
                        key={km}
                        type="button"
                        aria-pressed={radiusKm === km}
                        onClick={() => setRadiusKm(km)}
                        className={`min-h-11 rounded-xl border text-[14px] font-semibold ${radiusKm === km ? CHIP_ON : CHIP_OFF}`}
                      >
                        {km} km
                      </button>
                    ))}
                  </div>
                </fieldset>

                <fieldset>
                  <legend className={SMALL_LABEL}>How closely to check each business</legend>
                  <div className="mt-1.5 space-y-2">
                    {CHECK_LEVELS.map((m) => (
                      <label
                        key={m.id}
                        className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 ${level === m.id ? CHIP_ON : CHIP_OFF}`}
                      >
                        <input
                          type="radio"
                          name="level"
                          checked={level === m.id}
                          onChange={() => setLevel(m.id)}
                          className="mt-0.5 h-5 w-5 shrink-0 accent-emerald-600"
                        />
                        <span className="text-[14px]">
                          <span className="font-semibold">{m.title}.</span> {m.text}
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>

                <fieldset>
                  <legend className={SMALL_LABEL}>Only show me</legend>
                  <div className="mt-0.5">
                    {[
                      { on: needContact, set: setNeedContact, text: "Businesses with a phone or email" },
                      { on: noWebsite, set: setNoWebsite, text: "Businesses without a website" },
                      { on: skipSaved, set: setSkipSaved, text: "Businesses not in my saved lists yet" },
                    ].map((f) => (
                      <label key={f.text} className="flex min-h-11 cursor-pointer items-center gap-3 text-[15px] text-[#111216]">
                        <input
                          type="checkbox"
                          checked={f.on}
                          onChange={(e) => f.set(e.target.checked)}
                          className="h-5 w-5 shrink-0 rounded accent-emerald-600"
                        />
                        {f.text}
                      </label>
                    ))}
                  </div>
                </fieldset>
              </div>
            </details>
          </div>

          {/* Stays at the bottom of the screen on phones while the form is in view. */}
          <div className="sticky bottom-0 z-20 rounded-b-2xl border-t border-[#E4E1D8] bg-white px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 sm:px-7 sm:pb-5 sm:pt-4">
            {error ? (
              <p role="alert" className="mb-2.5 flex items-start gap-2 text-[14px] font-medium text-rose-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                {error.text}
              </p>
            ) : null}
            <button
              type="submit"
              disabled={submitting}
              className="flex min-h-13 w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 text-[16px] font-bold text-white transition-colors hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:opacity-70"
            >
              {submitting ? <Loader2 className="h-5 w-5 animate-spin" /> : <Search className="h-5 w-5 shrink-0" />}
              <span className="truncate">
                {submitting
                  ? "Starting…"
                  : business.trim() && city.trim()
                    ? `Find ${effectiveCount} ${businessLabel} in ${city.trim()}`
                    : "Find customers"}
              </span>
            </button>
            <p className="mt-2 min-h-5 text-center text-[13px] text-[#4B4F5C]">
              {!authReady ? null : !user ? (
                <>
                  First search is free, no sign-up.{" "}
                  <Link
                    href="/login?next=/workspace"
                    className="font-semibold text-emerald-800 underline underline-offset-2"
                  >
                    Log in
                  </Link>
                </>
              ) : (
                <>
                  1 credit per business shown in full. You have {user.credits_remaining.toLocaleString()}.
                  {user.plan === "free_trial" ? ` Free plan shows the top ${user.unlocked_per_run} in full.` : ""}
                </>
              )}
            </p>
          </div>
        </form>

        <SamplePanel message={message} />
      </div>

      <UpgradeModal
        open={upgradeOpen}
        onClose={() => {
          pendingLaunch.current = false;
          setUpgradeOpen(false);
        }}
        user={user}
        reason={
          !user
            ? "Sign up free to get 25 credits and run this search."
            : user.credits_remaining <= 0
              ? "You have used all your credits. Buy a credit pack to keep finding new businesses."
              : undefined
        }
        onUpgraded={(next) => {
          setUser(next);
          if (pendingLaunch.current) {
            pendingLaunch.current = false;
            setTimeout(() => launch(next), 100);
          }
        }}
      />
    </div>
  );
}

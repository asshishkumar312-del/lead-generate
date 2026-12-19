"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, ChevronDown, History, Loader2, LocateFixed, Lock, Plus, Search, X } from "lucide-react";
import {
  createCrawlRun,
  fetchCategories,
  fetchCurrentUser,
  getApiBase,
  getAuthToken,
  getCachedUser,
  nearbyCity,
  previewGeocode,
  suggestPlaces,
} from "@/lib/api";
import {
  BUSINESS_TYPES,
  CHECK_LEVELS,
  COUNTRIES,
  LEAD_COUNTS,
  OFFER_IDEAS,
  PRESETS,
  RADIUS_KM,
  addRecentSearches,
  guessCountry,
  loadRecentSearches,
  loadSavedSearch,
  resolveBusiness,
  saveSearch,
} from "@/lib/searchOptions";
import type { RecentSearch } from "@/lib/searchOptions";
import type { CategoryOption, CrawlRunSummary, FreshnessMode, GeocodePreviewResponse, UserAccount } from "@/lib/types";
import { SamplePanel } from "./SamplePanel";
import { SearchProgress } from "./SearchProgress";
import { SuggestField } from "./SuggestField";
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

const LINK_BUTTON =
  "inline-flex min-h-10 items-center gap-1.5 text-[14px] font-semibold text-emerald-800 underline-offset-4 hover:underline";
const MAX_CITIES = 5;

type Field = "business" | "city" | "offer";
type Place = { city: string; region: string; country: string };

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
  const [region, setRegion] = useState("");
  const [moreCities, setMoreCities] = useState<Place[]>([]);
  const [locating, setLocating] = useState(false);
  const [locationNote, setLocationNote] = useState("");
  const [recent, setRecent] = useState<RecentSearch[]>([]);
  const [trades, setTrades] = useState<string[]>([]);
  const [count, setCount] = useState(20);
  const [offer, setOffer] = useState("");
  const [senderName, setSenderName] = useState("");
  const [senderCompany, setSenderCompany] = useState("");
  const [radiusKm, setRadiusKm] = useState(5);
  const [level, setLevel] = useState<FreshnessMode>("balanced_crawl");
  const [needContact, setNeedContact] = useState(true);
  const [noWebsite, setNoWebsite] = useState(false);
  const [skipSaved, setSkipSaved] = useState(true);
  const [needEmail, setNeedEmail] = useState(false);
  const [needWhatsapp, setNeedWhatsapp] = useState(false);
  const [skipChains, setSkipChains] = useState(false);
  const [excludeWords, setExcludeWords] = useState("");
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
  const geoKey = [country, region, city, area].map((x) => x.trim().toLowerCase()).join("|");
  const place = geo?.key === geoKey ? geo.res : null;
  const visibleTypes = showAllTypes ? BUSINESS_TYPES : BUSINESS_TYPES.slice(0, 6);

  const maxCount = maxLeads(user);
  const cityCount = moreCities.length + (city.trim() ? 1 : 0);
  const effectiveCount = perCity(user, Math.max(1, cityCount));

  /** Businesses to find in each city: paid credits are shared between the cities. */
  function perCity(account: UserAccount | null, cities: number): number {
    const wanted = Math.min(count, maxLeads(account));
    if (!account) return Math.min(wanted, 10);
    // The free plan pays for the businesses shown in full, not for every one found.
    if (account.plan === "free_trial" && cities > 1) return wanted;
    return Math.min(wanted, Math.max(1, Math.floor(account.credits_remaining / cities)));
  }

  useEffect(() => {
    fetchCategories()
      .then((data) => {
        setCategories(data.categories);
        setTrades(data.trades);
      })
      .catch(() => {});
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
    const start: Partial<RecentSearch> = link.business || link.city ? link : saved;
    setBusiness(start.business || "");
    setCity(start.city || "");
    setRegion(start.region || "");
    setRecent(loadRecentSearches());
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
      previewGeocode({ country: country.trim(), city: city.trim(), area: area.trim(), region })
        .then((res) => {
          if (active) setGeo({ key: geoKey, res });
        })
        .catch(() => {});
    }, 600);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [geoKey, country, city, area, region]);

  // Groups the letters of one search into one session, when Google is used.
  const session = useRef("");
  function placeSession(): string {
    session.current ||= crypto.randomUUID?.() ?? "";
    return session.current;
  }

  function choosePlace(p: { name: string; region?: string; country?: string }) {
    session.current = "";
    setCity(p.name);
    setRegion(p.region || "");
    if (p.country) setCountry(p.country);
    setArea("");
    setLocationNote("");
    setError(null);
  }

  /** auto: started by the page, so it stays quiet when refused and never replaces typed text. */
  function locate(auto = false) {
    const say = (text: string) => {
      if (!auto) setLocationNote(text);
    };
    if (!navigator.geolocation) {
      say("This browser cannot share a location. Type your city instead.");
      return;
    }
    setLocating(true);
    setLocationNote("");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        nearbyCity(pos.coords.latitude, pos.coords.longitude)
          .then((found) => {
            if (auto && cityRef.current?.value) return;
            if (found) choosePlace(found);
            else say("We found no city near you. Type one instead.");
          })
          .catch(() => say("Your location could not be checked. Type your city instead."))
          .finally(() => setLocating(false));
      },
      (err) => {
        setLocating(false);
        say(
          err.code === err.PERMISSION_DENIED
            ? "Location is blocked in your browser. Allow it, or type your city."
            : "Your location was not found. Type your city instead.",
        );
      },
      { timeout: 10000, maximumAge: 600000 },
    );
  }

  // Fill in the visitor's own city by default. The browser asks for permission first.
  const autoLocate = useEffectEvent(() => {
    if (!cityRef.current?.value) locate(true);
  });
  useEffect(() => {
    const timer = setTimeout(autoLocate, 600); // after the last search or the opened link is filled in
    return () => clearTimeout(timer);
  }, []);

  function addCity() {
    if (!user) {
      setUpgradeOpen(true);
      return;
    }
    const next = { city: city.trim(), region, country };
    const same = (p: Place) => p.city === next.city && p.region === next.region && p.country === next.country;
    if (!moreCities.some(same)) setMoreCities([...moreCities, next]);
    setCity("");
    setRegion("");
    setArea("");
    cityRef.current?.focus();
  }

  function openRecent(r: RecentSearch) {
    setBusiness(r.business);
    setCity(r.city);
    setRegion(r.region || "");
    setCountry(r.country);
    setArea(r.area || "");
    setMoreCities([]);
    setError(null);
  }

  function suggestBusiness(text: string) {
    const q = text.trim().toLowerCase();
    if (!q) return { suggestions: [] };
    const all = [...new Set([...BUSINESS_TYPES.map((t) => t.label), ...trades])];
    const starts = all.filter((t) => t.toLowerCase().startsWith(q));
    const inside = all.filter((t) => !starts.includes(t) && t.toLowerCase().includes(` ${q}`));
    const found = [...starts, ...inside].slice(0, 6);
    const done = found.length === 1 && found[0].toLowerCase() === q;
    return { suggestions: done ? [] : found.map((name) => ({ name })) };
  }

  function fail(text: string, field: Field) {
    setError({ text, field });
    ({ business: businessRef, city: cityRef, offer: offerRef })[field].current?.focus();
  }

  async function launch(account: UserAccount | null = user) {
    setError(null);
    if (business.trim().length < 2) return fail("Type a kind of business, for example “dentists”.", "business");
    if (city.trim() ? city.trim().length < 2 : !moreCities.length) return fail("Type the city to search in.", "city");
    if (offer.trim() && offer.trim().length < 3) return fail("Describe your offer in a few more words.", "offer");

    const payer = getAuthToken() ? account : null;
    if (payer && payer.credits_remaining <= 0) {
      setUpgradeOpen(true);
      return;
    }

    const current: Place = { city: city.trim(), region, country: country.trim() };
    const targets = [...moreCities, ...(current.city ? [current] : [])].slice(0, payer ? MAX_CITIES : 1);
    if (payer && targets.length > 1) {
      const each = payer.plan === "free_trial" ? payer.unlocked_per_run : 5;
      if (payer.credits_remaining < each * targets.length) {
        setError({
          text: `You have ${payer.credits_remaining} credits, and each city needs at least ${each}. Remove a city or buy credits.`,
        });
        return;
      }
    }

    setSubmitting(true);
    const started: string[] = [];
    try {
      if (current.city) {
        // Check the city first: a typing mistake must not use up the free search.
        const found =
          place ?? (await previewGeocode({ country: current.country, city: current.city, area: area.trim(), region }));
        setGeo({ key: geoKey, res: found });
        if (!found.valid) {
          setSubmitting(false);
          return fail(found.message || `We could not find ${current.city} in ${country}. Check the spelling.`, "city");
        }
      }

      const payload = {
        category,
        custom_keyword: keyword,
        radius_km: radiusKm,
        // The API takes 5 or more and lowers it to the credits left.
        target_count: Math.max(5, perCity(payer, targets.length)),
        freshness_mode: level,
        require_phone_or_email: needContact,
        only_missing_website: noWebsite,
        require_email: needEmail,
        require_whatsapp: needWhatsapp,
        skip_chains: skipChains,
        exclude_words: excludeWords.trim(),
        deduplicate_across_runs: skipSaved,
        pitch_goal: offer.trim() || defaultOffer,
        sender_name: senderName.trim() || "[Your name]",
        sender_company: senderCompany.trim() || "[Your business]",
      };
      const onlyArea = targets.length === 1 && current.city ? area.trim() : "";
      for (const target of targets) {
        started.push((await createCrawlRun({ ...payload, ...target, area: onlyArea })).run_id);
      }
      saveSearch({ business, ...targets[targets.length - 1], area: onlyArea, offer, senderName, senderCompany });
      addRecentSearches(targets.map((target) => ({ business, ...target, area: onlyArea })));
      if (started.length > 1) {
        router.push("/runs");
        return;
      }
      setLiveRun({ id: started[0], status: "running", progress_pct: 6 });
      setRunning(true);
      window.scrollTo({ top: 0 });
      follow(started[0]);
    } catch (err) {
      if (started.length) {
        // Some cities did start: show those instead of losing them.
        router.push("/runs");
        return;
      }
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
        <SearchProgress run={liveRun} title={`Finding ${businessLabel} in ${city.trim() || moreCities[0]?.city || "your city"}`} saved={Boolean(user)} />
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
            {recent.length ? (
              <div className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
                <span className="flex shrink-0 items-center gap-1.5 text-[13.5px] font-semibold text-[#4B4F5C]">
                  <History className="h-4 w-4" /> Recent
                </span>
                {recent.map((r) => (
                  <button
                    key={[r.business, r.city, r.region, r.country, r.area].join("|")}
                    type="button"
                    onClick={() => openRecent(r)}
                    className={`${CHIP} ${CHIP_OFF} max-w-64 shrink-0 truncate`}
                  >
                    {r.business} in {r.area ? `${r.area}, ` : ""}
                    {r.city}
                  </button>
                ))}
              </div>
            ) : null}
            <div>
              <label htmlFor="business" className={LABEL}>
                Who do you want to reach?
              </label>
              <SuggestField
                id="business"
                inputRef={businessRef}
                value={business}
                onText={setBusiness}
                onPick={(s) => {
                  setBusiness(s.name);
                  setError(null);
                }}
                load={suggestBusiness}
                delay={0}
                placeholder="Any business type, e.g. plumbers"
                maxLength={80}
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
              {moreCities.length ? (
                <ul aria-label="Cities in this search" className="mb-3 flex flex-wrap gap-2">
                  {moreCities.map((p) => (
                    <li key={`${p.city}|${p.region}|${p.country}`}>
                      <button
                        type="button"
                        onClick={() => setMoreCities(moreCities.filter((x) => x !== p))}
                        aria-label={`Remove ${p.city}`}
                        className={`${CHIP} ${CHIP_ON} inline-flex items-center gap-1.5`}
                      >
                        {p.city}
                        <X className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="city" className={LABEL}>
                    City
                  </label>
                  <SuggestField
                    id="city"
                    inputRef={cityRef}
                    value={city}
                    onText={(text) => {
                      setCity(text);
                      setRegion("");
                      setLocationNote("");
                    }}
                    onPick={choosePlace}
                    load={(query) => suggestPlaces({ kind: "city", query, country, session: placeSession() })}
                    listClassName="w-[calc(200%+0.75rem)]"
                    placeholder="e.g. Pune"
                    maxLength={100}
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
                    onChange={(e) => {
                      setCountry(e.target.value);
                      setRegion("");
                    }}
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
              <p id="city-status" className="mt-2 flex min-h-5 items-start gap-1.5 text-[13.5px]" aria-live="polite">
                {locationNote ? (
                  <span className="text-rose-700">{locationNote}</span>
                ) : city.trim().length < 2 ? null : !place ? (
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
              <div className="-mb-2 mt-1 flex flex-wrap gap-x-5">
                <button type="button" onClick={() => locate()} disabled={locating} className={LINK_BUTTON}>
                  {locating ? <Loader2 className="h-4 w-4 animate-spin" /> : <LocateFixed className="h-4 w-4" />}
                  Use my location
                </button>
                {place?.valid && moreCities.length < MAX_CITIES - 1 ? (
                  <button type="button" onClick={addCity} className={LINK_BUTTON}>
                    <Plus className="h-4 w-4" />
                    Add another city
                  </button>
                ) : null}
              </div>
            </div>

            <fieldset>
              <legend className={LABEL}>{cityCount > 1 ? "How many businesses in each city?" : "How many businesses?"}</legend>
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

            <fieldset>
              <legend className={LABEL}>
                Only businesses that <span className="font-normal text-[#4B4F5C]">(optional)</span>
              </legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {[
                  { on: needEmail, set: setNeedEmail, text: "Have an email", web: true },
                  { on: needWhatsapp, set: setNeedWhatsapp, text: "Are on WhatsApp", web: false },
                  { on: noWebsite, set: setNoWebsite, text: "Have no website", web: false },
                  { on: skipChains, set: setSkipChains, text: "Are not a chain", web: false },
                ].map((f) => (
                  <button
                    key={f.text}
                    type="button"
                    aria-pressed={f.on}
                    onClick={() => {
                      f.set(!f.on);
                      // Most emails are on the websites, which the quick check does not open.
                      if (f.web && !f.on && level === "fast_directory") setLevel("balanced_crawl");
                    }}
                    className={`${CHIP} ${f.on ? CHIP_ON : CHIP_OFF}`}
                  >
                    {f.text}
                  </button>
                ))}
              </div>
              {needEmail || needWhatsapp || noWebsite || skipChains ? (
                <p className="mt-2 text-[13.5px] text-[#4B4F5C]">
                  {needEmail && noWebsite
                    ? "Few businesses without a website list an email, so expect a short list."
                    : "You pay only for businesses that match, so the list can be shorter."}
                </p>
              ) : null}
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

                {cityCount > 1 ? null : (
                  <div>
                    <label htmlFor="area" className={SMALL_LABEL}>
                      Area in the city
                    </label>
                    <SuggestField
                      id="area"
                      value={area}
                      onText={setArea}
                      onPick={(s) => {
                        session.current = "";
                        setArea(s.name);
                      }}
                      load={(query) =>
                        city.trim().length < 2
                          ? { suggestions: [] }
                          : suggestPlaces({ kind: "area", query, country, city: city.trim(), region, session: placeSession() })
                      }
                      delay={350}
                      openOnFocus
                      maxLength={120}
                      placeholder="e.g. Koregaon Park"
                      className={`${FIELD} mt-1.5`}
                    />
                  </div>
                )}

                <div>
                  <label htmlFor="exclude" className={SMALL_LABEL}>
                    Leave out names with these words
                  </label>
                  <input
                    id="exclude"
                    value={excludeWords}
                    onChange={(e) => setExcludeWords(e.target.value)}
                    maxLength={200}
                    placeholder="e.g. hospital, franchise"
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
                  : !business.trim() || !cityCount
                    ? "Find customers"
                    : cityCount > 1
                      ? `Find ${businessLabel} in ${cityCount} cities`
                      : `Find ${effectiveCount} ${businessLabel} in ${city.trim() || moreCities[0].city}`}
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

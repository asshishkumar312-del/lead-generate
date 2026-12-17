"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Check,
  ChevronDown,
  Compass,
  Download,
  Globe,
  Layers,
  MessageCircle,
  Radar,
  ShieldCheck,
  Sparkles,
  Terminal,
  X,
  Zap,
} from "lucide-react";
import { getSampleExportUrl } from "@/lib/api";
import { HowItWorksVideoPlayer } from "./HowItWorksVideoPlayer";
import { GLOBE_NODES, InteractiveGlobe3D } from "./InteractiveGlobe3D";
import { SpotlightCard } from "./SpotlightCard";

const MARQUEE_ITEMS = [
  "3D TERRITORY DISCOVERY",
  "LIVE DIRECTORY INTELLIGENCE",
  "GEO-VERIFIED NEIGHBORHOODS",
  "REAL-TIME EMAIL DISCOVERY",
  "DECISION-MAKER SIGNALS",
  "WHATSAPP READY FORMATTING",
  "STYLED .XLSX WORKBOOKS",
  "1-CLICK OUTREACH STUDIO",
];

const PRICING_TIERS = [
  {
    name: "Starter",
    monthly: 29,
    annual: 23,
    tagline: "For solo freelancers & boutique consultants starting outbound.",
    leads: "500 verified leads / mo",
    features: [
      "Fast Directory & Balanced Enrichment",
      "CSV exports with full outreach columns",
      "WhatsApp international number formatting",
      "Personalized Email & WA draft generators",
    ],
    highlighted: false,
  },
  {
    name: "Growth",
    monthly: 79,
    annual: 63,
    tagline: "Built for agencies & SaaS teams scaling daily B2B acquisition.",
    leads: "3,000 verified leads / mo",
    features: [
      "Deep Contact Audit (contact & about pages)",
      "Styled multi-sheet Excel (.xlsx) workbooks",
      "Outreach tone switcher & CRM status log",
      "Missing-website & booking-gap filters",
    ],
    highlighted: true,
  },
  {
    name: "Agency Scale",
    monthly: 199,
    annual: 159,
    tagline: "High-volume territory sweeps across multiple client cities.",
    leads: "15,000 verified leads / mo",
    features: [
      "Concurrent high-speed discovery queue",
      "Unlimited campaigns & saved workspaces",
      "Multi-source global territory resolution",
      "Custom team sender profiles & playbooks",
    ],
    highlighted: false,
  },
];

const FAQS = [
  {
    q: "Where does Vantage pull business leads from?",
    a: "Every query runs live against verified public business directories and concurrently inspects each business's public website to extract listed emails, phones, owner/founder names, and social handles.",
  },
  {
    q: "How does the WhatsApp & Email outreach workflow work?",
    a: "Vantage normalizes phone numbers using the target country's international dialing prefix (+1, +44, +91, +971, etc.) and generates tailored Email and WhatsApp drafts based on your pitch. Click any lead row, choose WhatsApp or Email, adjust the tone if desired, and launch directly into WhatsApp Web or your Mail client.",
  },
  {
    q: "What is inside the Excel (.xlsx) and CSV exports?",
    a: "Exports include Business Name, Category, Contact/Owner, Phone, WhatsApp-Ready number, Email, Website, Full Address, Lead Score, Qualification Signals, How-to-Approach Strategy, Personalized Email Subject & Body, and Personalized WhatsApp Message. The .xlsx file also adds a Campaign Summary sheet.",
  },
  {
    q: "Can I target niches outside restaurants?",
    a: "Yes. Vantage ships with 10 curated local B2B categories (Restaurants, Cafes, Dental & Medical, Salons & Spas, Hotels, Fitness, Real Estate, Auto Repair, Law & Accounting, Retail) plus a Custom Niche query mode for any keyword.",
  },
];

const COMPARISON_ROWS = [
  ["Territory verification before search", "Manual guessing on maps", "Live coordinate & dial-code lock"],
  ["Public email & owner extraction", "Clicking 40 websites by hand", "Automated multi-page extraction"],
  ["Spreadsheet formatting", "Messy copy-paste rows", "Styled multi-sheet .xlsx + CSV"],
  ["Personalized outreach copy", "Generic templates", "Signal-aware Email & WhatsApp drafts"],
  ["1-Click WhatsApp & Mail launch", "Manual number formatting", "Ready-to-send launch + status tracking"],
];

export function MarketingLanding() {
  const router = useRouter();
  const [selectedCityId, setSelectedCityId] = useState(GLOBE_NODES[0].id);

  const [quickCategory, setQuickCategory] = useState("restaurants");
  const [quickCity, setQuickCity] = useState("Austin");
  const [quickCountry, setQuickCountry] = useState("United States");

  const [annualBilling, setAnnualBilling] = useState(true);
  const [selectedPlanModal, setSelectedPlanModal] = useState<string | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  function handleQuickLaunch(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams({
      category: quickCategory,
      city: quickCity.trim() || "Austin",
      country: quickCountry.trim() || "United States",
    });
    router.push(`/workspace?${params.toString()}`);
  }

  function handleActivatePlan(planName: string) {
    try {
      window.localStorage.setItem("vantage_plan", `${planName} Plan`);
    } catch {
      // ignore
    }
    setSelectedPlanModal(planName);
  }

  return (
    <div className="relative overflow-hidden bg-[#FAF9F5]">
      {/* ASYMMETRIC LIGHT 3D HERO */}
      <section className="relative border-b border-[#E4E1D8] light-grid pt-8 pb-20 sm:pt-12 lg:pb-24">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 65% 50% at 72% 35%, rgba(16, 185, 129, 0.09), rgba(37, 99, 235, 0.05) 45%, transparent 75%)",
          }}
        />

        <div className="relative mx-auto grid max-w-[1320px] grid-cols-1 items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55 }}
            className="lg:col-span-6"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-600" />
              <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em] text-emerald-800">
                Public-Source Lead Intelligence
              </span>
            </div>

            <h1 className="mt-6 text-[40px] font-extrabold leading-[1.06] tracking-[-0.035em] text-[#111216] sm:text-[54px] xl:text-[62px]">
              Turn any city into{" "}
              <span className="font-serif italic font-normal text-emerald-700">
                qualified pipeline
              </span>{" "}
              on autopilot.
            </h1>

            <p className="mt-5 max-w-xl text-[15.5px] leading-[1.65] text-[#4B4F5C] sm:text-[17px]">
              Qualify a niche, lock onto a city or street, extract verified emails &amp; phone numbers, export styled Excel sheets, and launch 1-click WhatsApp or Email outreach.
            </p>

            {/* HERO QUICK-LAUNCH SEARCH BAR */}
            <form
              onSubmit={handleQuickLaunch}
              className="mt-8 rounded-2xl border border-[#DFDCD2] bg-white p-2 shadow-[0_20px_44px_-18px_rgba(17,18,22,0.14)] focus-within:border-emerald-600 focus-within:ring-4 focus-within:ring-emerald-500/10"
            >
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                <div className="sm:col-span-4">
                  <label className="block px-2.5 pt-1 font-mono text-[9.5px] font-semibold uppercase tracking-wider text-[#7C8190]">
                    Niche
                  </label>
                  <select
                    value={quickCategory}
                    onChange={(e) => setQuickCategory(e.target.value)}
                    aria-label="Target niche"
                    className="w-full bg-transparent px-2.5 pb-1.5 text-[13px] font-semibold text-[#111216] outline-none"
                  >
                    <option value="restaurants">Restaurants</option>
                    <option value="cafes">Cafes &amp; Bakeries</option>
                    <option value="dental_medical">Dental Clinics</option>
                    <option value="salons_spas">Salons &amp; Spas</option>
                    <option value="hotels">Boutique Hotels</option>
                    <option value="fitness">Gyms &amp; Fitness</option>
                    <option value="real_estate">Real Estate</option>
                  </select>
                </div>

                <div className="border-t border-[#ECE9E0] sm:col-span-4 sm:border-l sm:border-t-0">
                  <label className="block px-2.5 pt-1 font-mono text-[9.5px] font-semibold uppercase tracking-wider text-[#7C8190]">
                    City &amp; Country
                  </label>
                  <div className="flex items-center gap-1 px-2.5 pb-1.5">
                    <input
                      type="text"
                      value={quickCity}
                      onChange={(e) => setQuickCity(e.target.value)}
                      placeholder="City"
                      className="w-1/2 bg-transparent text-[13px] font-semibold text-[#111216] outline-none placeholder:text-[#9CA3AF]"
                    />
                    <span className="text-[#D5D1C5]">/</span>
                    <input
                      type="text"
                      value={quickCountry}
                      onChange={(e) => setQuickCountry(e.target.value)}
                      placeholder="Country"
                      className="w-1/2 bg-transparent text-[13px] text-[#4B4F5C] outline-none placeholder:text-[#9CA3AF]"
                    />
                  </div>
                </div>

                <div className="sm:col-span-4">
                  <button
                    type="submit"
                    className="flex h-full w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-[13px] font-bold text-white shadow-sm transition-all hover:bg-emerald-700"
                  >
                    <Radar className="h-4 w-4" />
                    Find Leads
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </form>

            <div className="mt-7 flex flex-wrap items-center gap-6 border-t border-[#E4E1D8] pt-6">
              <div>
                <span className="block font-mono text-[20px] font-bold text-[#111216]">
                  10+ Niches
                </span>
                <span className="text-[12px] text-[#4B4F5C]">
                  Or Any Custom Keyword
                </span>
              </div>
              <div className="h-7 w-px bg-[#E4E1D8]" />
              <div>
                <span className="block font-mono text-[20px] font-bold text-emerald-700">
                  .XLSX + CSV
                </span>
                <span className="text-[12px] text-[#4B4F5C]">
                  Formatted Workbooks
                </span>
              </div>
              <div className="h-7 w-px bg-[#E4E1D8]" />
              <div>
                <span className="block font-mono text-[20px] font-bold text-blue-700">
                  WA + Email
                </span>
                <span className="text-[12px] text-[#4B4F5C]">
                  1-Click Outreach Studio
                </span>
              </div>
              <a
                href={getSampleExportUrl()}
                download
                className="ml-auto inline-flex items-center gap-1.5 rounded-xl border border-[#DFDCD2] bg-white px-3.5 py-2 text-[12px] font-semibold text-[#111216] shadow-xs transition-colors hover:border-emerald-600 hover:text-emerald-700"
              >
                <Download className="h-3.5 w-3.5 text-emerald-600" />
                Download Sample .XLSX
              </a>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.7, delay: 0.1 }}
            className="lg:col-span-6"
          >
            <InteractiveGlobe3D
              selectedCityId={selectedCityId}
              onSelectCity={(node) => {
                setSelectedCityId(node.id);
                setQuickCity(node.city);
                setQuickCountry(node.country);
              }}
            />
          </motion.div>
        </div>
      </section>

      {/* MARQUEE STRIP */}
      <div className="overflow-hidden border-b border-[#E4E1D8] bg-white py-3.5">
        <div className="animate-marquee flex items-center gap-10 whitespace-nowrap">
          {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, idx) => (
            <div
              key={idx}
              className="flex items-center gap-3 font-mono text-[11px] font-semibold tracking-[0.14em] text-[#4B4F5C]"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
              <span>{item}</span>
            </div>
          ))}
        </div>
      </div>

      {/* INTERACTIVE HOW-IT-WORKS VIDEO WALKTHROUGH FOR BUSINESSES */}
      <HowItWorksVideoPlayer />

      {/* SPOTLIGHT BENTO GRID WITH BRIGHT EDITORIAL VISUALS */}
      <section className="mx-auto max-w-[1320px] px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-blue-700">
              Platform Capabilities
            </span>
            <h2 className="mt-2 text-[30px] font-extrabold tracking-[-0.03em] text-[#111216] sm:text-[40px]">
              Built like an internal{" "}
              <span className="font-serif italic font-normal text-blue-700">
                revenue engine
              </span>
              .
            </h2>
          </div>
          <Link
            href="/workspace"
            className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-emerald-700 hover:text-emerald-800"
          >
            Open Lead Studio <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
          <SpotlightCard className="group overflow-hidden p-0 md:col-span-7">
            <div className="grid h-full grid-cols-1 sm:grid-cols-12">
              <div className="p-7 sm:col-span-7">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase text-emerald-700">
                    <Terminal className="h-4 w-4" />
                    Concurrent Enrichment
                  </span>
                  <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-800">
                    LIVE SITE AUDIT
                  </span>
                </div>
                <h3 className="mt-4 text-[22px] font-bold text-[#111216]">
                  Finds public emails, owner names, and website blind spots automatically.
                </h3>
                <p className="mt-2 text-[14px] leading-relaxed text-[#4B4F5C]">
                  Instead of dumping raw map pins, Vantage inspects homepages and contact pages to extract real decision-maker names, direct emails, SSL status, and missing booking flows.
                </p>
                <div className="mt-5 flex flex-wrap gap-2 font-mono text-[11px]">
                  <span className="rounded-lg border border-[#E4E1D8] bg-[#FAF9F5] px-2.5 py-1.5 text-emerald-800">
                    ✓ Direct email scan
                  </span>
                  <span className="rounded-lg border border-[#E4E1D8] bg-[#FAF9F5] px-2.5 py-1.5 text-blue-800">
                    ✓ Owner detection
                  </span>
                  <span className="rounded-lg border border-[#E4E1D8] bg-[#FAF9F5] px-2.5 py-1.5 text-amber-800">
                    ✓ Booking gap audit
                  </span>
                </div>
              </div>
              <div className="relative min-h-[220px] overflow-hidden border-t border-[#E4E1D8] sm:col-span-5 sm:border-l sm:border-t-0">
                <img
                  src="/images/light-team.jpg"
                  alt="Sales team collaborating with Vantage"
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
              </div>
            </div>
          </SpotlightCard>

          <SpotlightCard
            className="p-7 md:col-span-5"
            spotlightColor="rgba(37, 99, 235, 0.08)"
          >
            <span className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase text-blue-700">
              <Compass className="h-4 w-4" />
              Pre-Flight Geo Lock
            </span>
            <h3 className="mt-4 text-[22px] font-bold text-[#111216]">
              Validates every market before you spend a credit.
            </h3>
            <p className="mt-2 text-[14px] leading-relaxed text-[#4B4F5C]">
              Checks city, neighborhood, and km radius against live territory data and auto-maps international phone dial codes for WhatsApp.
            </p>
            <div className="mt-5 rounded-xl border border-[#E4E1D8] bg-[#FAF9F5] p-3.5 font-mono text-[11.5px] font-medium text-[#4B4F5C]">
              <div className="flex justify-between">
                <span>IND → +91</span>
                <span>GBR → +44</span>
                <span>USA → +1</span>
                <span>ARE → +971</span>
              </div>
            </div>
          </SpotlightCard>

          <SpotlightCard
            className="p-7 md:col-span-5"
            spotlightColor="rgba(217, 119, 6, 0.08)"
          >
            <span className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase text-amber-700">
              <Download className="h-4 w-4" />
              Boardroom-Ready Sheets
            </span>
            <h3 className="mt-4 text-[22px] font-bold text-[#111216]">
              Styled Excel (.xlsx) &amp; UTF-8 CSV in one click.
            </h3>
            <p className="mt-2 text-[14px] leading-relaxed text-[#4B4F5C]">
              Includes frozen panes, auto-filters, color-coded lead scores, clickable URLs, personalized outreach columns, and a Campaign Summary tab.
            </p>
          </SpotlightCard>

          <SpotlightCard className="group overflow-hidden p-0 md:col-span-7">
            <div className="grid h-full grid-cols-1 sm:grid-cols-12">
              <div className="p-7 sm:col-span-7">
                <span className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase text-emerald-700">
                  <MessageCircle className="h-4 w-4" />
                  Unified Outreach Studio
                </span>
                <h3 className="mt-4 text-[22px] font-bold text-[#111216]">
                  Click any lead → pick WhatsApp or Email → launch with pre-written context.
                </h3>
                <p className="mt-2 text-[14px] leading-relaxed text-[#4B4F5C]">
                  Every row includes a concrete &ldquo;How to Approach&rdquo; playbook and a 3-tone regenerator (Consultative, Casual, Ultra-Short). Launching WhatsApp or Mail logs the touchpoint automatically.
                </p>
              </div>
              <div className="relative min-h-[220px] overflow-hidden border-t border-[#E4E1D8] sm:col-span-5 sm:border-l sm:border-t-0">
                <img
                  src="/images/light-restaurants.jpg"
                  alt="Modern bistro prospect venue"
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
              </div>
            </div>
          </SpotlightCard>
        </div>
      </section>

      {/* TARGET VERTICALS VISUAL SHOWCASE */}
      <section className="mx-auto max-w-[1320px] px-4 py-16 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-700">
              High-Converting Verticals
            </span>
            <h2 className="mt-2 text-[30px] font-extrabold tracking-[-0.03em] text-[#111216] sm:text-[40px]">
              Tailored playbooks for every{" "}
              <span className="font-serif italic font-normal text-emerald-700">
                local business
              </span>
              .
            </h2>
          </div>
          <Link
            href="/workspace"
            className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[#111216] hover:text-emerald-700"
          >
            Explore all 10+ niches <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {[
            {
              title: "Restaurants, Cafes & Hospitality",
              tag: "AVG SCORE 86",
              pitch: "Pitch direct table reservations, zero-commission online ordering, or local supply contracts.",
              img: "/images/light-restaurants.jpg",
              href: "/workspace?preset=austin-restaurants",
            },
            {
              title: "Dental, Medical & Wellness Clinics",
              tag: "AVG SCORE 92",
              pitch: "Pitch automated patient recall, appointment booking widgets, or clinic marketing.",
              img: "/images/light-clinics.jpg",
              href: "/workspace?preset=london-dental",
            },
            {
              title: "B2B Growth & Agency Outbound Teams",
              tag: "3-TONE OUTREACH",
              pitch: "Filter businesses missing websites, export Excel sheets, and reach out via WhatsApp or Email.",
              img: "/images/light-team.jpg",
              href: "/workspace",
            },
          ].map((card) => (
            <Link
              key={card.title}
              href={card.href}
              className="paper-card group flex flex-col overflow-hidden rounded-2xl transition-transform duration-200 hover:-translate-y-1"
            >
              <div className="relative h-56 overflow-hidden">
                <img
                  src={card.img}
                  alt={card.title}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <span className="absolute left-4 top-4 rounded-full bg-white/95 px-2.5 py-1 font-mono text-[10px] font-bold text-emerald-800 shadow-sm">
                  {card.tag}
                </span>
              </div>
              <div className="flex flex-1 flex-col justify-between p-6">
                <div>
                  <h3 className="text-[18px] font-bold text-[#111216] group-hover:text-emerald-700 transition-colors">
                    {card.title}
                  </h3>
                  <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#4B4F5C]">
                    {card.pitch}
                  </p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1.5 font-mono text-[11.5px] font-semibold text-[#111216]">
                  Launch Preset <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* COMPARISON MATRIX */}
      <section className="mx-auto max-w-[1320px] px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-700">
            Why Teams Switch
          </span>
          <h2 className="mt-2 text-[30px] font-extrabold tracking-[-0.03em] text-[#111216] sm:text-[40px]">
            Replace 4 hours of manual prospecting with one clean workflow.
          </h2>
        </div>

        <div className="paper-card mt-8 overflow-hidden rounded-2xl">
          <div className="grid grid-cols-3 border-b border-[#E4E1D8] bg-[#FAF9F5] px-5 py-3.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#7C8190]">
            <span>Workflow Step</span>
            <span>Manual Prospecting</span>
            <span className="text-emerald-700">Vantage Platform</span>
          </div>
          {COMPARISON_ROWS.map(([label, manual, vantage]) => (
            <div
              key={label}
              className="grid grid-cols-1 gap-2 border-b border-[#ECE9E0] px-5 py-4 text-[13.5px] last:border-b-0 sm:grid-cols-3 sm:items-center"
            >
              <span className="font-semibold text-[#111216]">{label}</span>
              <span className="text-[#7C8190]">{manual}</span>
              <span className="inline-flex items-center gap-2 font-semibold text-emerald-700">
                <Check className="h-4 w-4 shrink-0" />
                {vantage}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* OPERATOR NOTES / SOCIAL PROOF */}
      <section className="border-y border-[#E4E1D8] bg-white py-16">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {[
              {
                initials: "MR",
                name: "Marcus Reid",
                role: "Founder · Hospitality Web Studio",
                quote:
                  "Filtering for restaurants without a direct reservation link gave us 34 qualified Austin leads in under two minutes — and the WhatsApp opener booked 6 demos the same afternoon.",
              },
              {
                initials: "AK",
                name: "Ananya Kapoor",
                role: "Growth Lead · Local Dental SaaS",
                quote:
                  "Having the Excel export formatted with owner names, approach notes, and WhatsApp-ready numbers saves our team at least 8 hours every Monday.",
              },
              {
                initials: "DL",
                name: "Daniel Lindqvist",
                role: "Managing Partner · Outbound Lab",
                quote:
                  "Vantage verifies the neighborhood first and audits live sites so our cold emails actually reference real opportunities.",
              },
            ].map((t) => (
              <div
                key={t.name}
                className="rounded-2xl border border-[#E4E1D8] bg-[#FAF9F5] p-6"
              >
                <p className="text-[14px] leading-relaxed text-[#272A34]">
                  &ldquo;{t.quote}&rdquo;
                </p>
                <div className="mt-5 flex items-center gap-3 border-t border-[#E4E1D8] pt-4">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-600 font-mono text-[12px] font-bold text-white">
                    {t.initials}
                  </span>
                  <div>
                    <div className="text-[13px] font-bold text-[#111216]">{t.name}</div>
                    <div className="text-[11.5px] text-[#4B4F5C]">{t.role}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SUBSCRIPTION PRICING */}
      <section id="pricing" className="mx-auto max-w-[1320px] px-4 py-20 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-700">
            Subscription Plans
          </span>
          <h2 className="mt-2 text-[34px] font-extrabold tracking-[-0.03em] text-[#111216] sm:text-[44px]">
            Simple plans built for{" "}
            <span className="font-serif italic font-normal text-emerald-700">
              growing businesses
            </span>
            .
          </h2>
          <p className="mt-3 text-[15.5px] text-[#4B4F5C]">
            Pick a subscription tier to unlock your Lead Studio session, or estimate your outbound ROI.
          </p>

          <div className="mt-7 inline-flex items-center gap-2 rounded-full border border-[#E4E1D8] bg-white p-1.5 shadow-sm">
            <button
              type="button"
              onClick={() => setAnnualBilling(false)}
              className={`rounded-full px-4 py-1.5 text-[12.5px] font-semibold transition-all ${
                !annualBilling ? "bg-[#111216] text-white" : "text-[#4B4F5C] hover:text-[#111216]"
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setAnnualBilling(true)}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-[12.5px] font-semibold transition-all ${
                annualBilling ? "bg-emerald-600 text-white" : "text-[#4B4F5C] hover:text-[#111216]"
              }`}
            >
              Annual
              <span className="rounded bg-white/20 px-1.5 py-0.5 font-mono text-[10px]">
                SAVE 20%
              </span>
            </button>
          </div>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-3">
          {PRICING_TIERS.map((tier) => {
            const price = annualBilling ? tier.annual : tier.monthly;
            return (
              <div
                key={tier.name}
                className={`relative flex flex-col justify-between rounded-2xl p-7 ${
                  tier.highlighted
                    ? "border-2 border-emerald-600 bg-white shadow-[0_24px_60px_-20px_rgba(5,150,105,0.22)]"
                    : "paper-card"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <h3 className="text-[19px] font-bold text-[#111216]">{tier.name}</h3>
                    {tier.highlighted ? (
                      <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-white">
                        Most Popular
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-2 text-[13.5px] text-[#4B4F5C]">{tier.tagline}</p>
                  <div className="mt-6 flex items-baseline gap-1.5">
                    <span className="font-mono text-[44px] font-bold tracking-tight text-[#111216]">
                      ${price}
                    </span>
                    <span className="text-[13px] text-[#7C8190]">/ month</span>
                  </div>
                  <div className="mt-2 inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-mono text-[11.5px] font-semibold text-emerald-800">
                    <Layers className="h-3.5 w-3.5" />
                    {tier.leads}
                  </div>

                  <ul className="mt-6 space-y-3 border-t border-[#ECE9E0] pt-6">
                    {tier.features.map((f) => (
                      <li key={f} className="flex items-start gap-2.5 text-[13.5px] text-[#272A34]">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => handleActivatePlan(tier.name)}
                  className={`mt-8 inline-flex w-full items-center justify-center gap-2 rounded-xl py-3 text-[13.5px] font-bold transition-all ${
                    tier.highlighted
                      ? "bg-emerald-600 text-white hover:bg-emerald-700"
                      : "border border-[#E4E1D8] bg-[#FAF9F5] text-[#111216] hover:border-[#111216]"
                  }`}
                >
                  Select {tier.name}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            );
          })}
        </div>

        <div className="mt-8 text-center">
          <Link
            href="/pricing"
            className="inline-flex items-center gap-1.5 font-mono text-[12px] font-semibold text-blue-700 hover:underline"
          >
            Open Interactive Outbound ROI Calculator →
          </Link>
        </div>
      </section>

      {/* FAQ ACCORDION */}
      <section className="mx-auto max-w-[920px] px-4 pb-20 sm:px-6 lg:px-8">
        <div className="text-center">
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-blue-700">
            FAQ
          </span>
          <h2 className="mt-2 text-[28px] font-extrabold tracking-[-0.03em] text-[#111216] sm:text-[36px]">
            Common questions before you launch
          </h2>
        </div>

        <div className="mt-8 space-y-3">
          {FAQS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={item.q} className="paper-card overflow-hidden rounded-2xl">
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="flex w-full items-center justify-between gap-4 px-6 py-4 text-left"
                >
                  <span className="text-[15px] font-semibold text-[#111216]">
                    {item.q}
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-[#4B4F5C] transition-transform duration-200 ${
                      isOpen ? "rotate-180 text-emerald-700" : ""
                    }`}
                  />
                </button>
                <AnimatePresence initial={false}>
                  {isOpen ? (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                    >
                      <div className="border-t border-[#ECE9E0] px-6 py-4 text-[13.5px] leading-relaxed text-[#4B4F5C]">
                        {item.a}
                      </div>
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="border-t border-[#E4E1D8] bg-white py-20">
        <div className="mx-auto max-w-3xl px-4 text-center">
          <h2 className="text-[34px] font-extrabold tracking-[-0.03em] text-[#111216] sm:text-[46px]">
            Ready to pull your first{" "}
            <span className="font-serif italic font-normal text-emerald-700">
              verified lead sheet
            </span>
            ?
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-[15.5px] text-[#4B4F5C]">
            Launch the Lead Studio, verify any city in seconds, and export ready-to-send prospects to Excel or WhatsApp.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
            <Link
              href="/workspace"
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3.5 text-[14.5px] font-bold text-white shadow-sm transition-all hover:bg-emerald-700"
            >
              <Zap className="h-4 w-4" />
              Launch Lead Studio Now
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/runs/339908533f"
              className="inline-flex items-center gap-2 rounded-xl border border-[#E4E1D8] bg-[#FAF9F5] px-5 py-3.5 text-[14.5px] font-semibold text-[#111216] hover:border-[#111216]"
            >
              Inspect Live Sample Sheet
            </Link>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-[#E4E1D8] bg-[#FAF9F5] py-10">
        <div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Globe className="h-4 w-4 text-emerald-700" />
            <span className="text-[13px] font-semibold text-[#111216]">
              Vantage Lead Workbench
            </span>
            <span className="font-mono text-[11px] text-[#7C8190]">
              · Public-source B2B discovery &amp; outreach
            </span>
          </div>
          <div className="flex items-center gap-5 text-[12.5px] text-[#4B4F5C]">
            <Link href="/workspace" className="hover:text-[#111216]">
              Lead Studio
            </Link>
            <Link href="/runs" className="hover:text-[#111216]">
              Campaigns
            </Link>
            <Link href="/pricing" className="hover:text-[#111216]">
              Pricing &amp; ROI
            </Link>
            <Link href="/terms" className="hover:text-[#111216]">
              Terms
            </Link>
            <Link href="/privacy" className="hover:text-[#111216]">
              Privacy
            </Link>
          </div>
        </div>
      </footer>

      {/* PLAN MODAL */}
      {selectedPlanModal ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#111216]/45 p-4 backdrop-blur-sm"
          onClick={() => setSelectedPlanModal(null)}
        >
          <div
            className="paper-card w-full max-w-md rounded-2xl p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-emerald-700">
                <ShieldCheck className="h-5 w-5" />
                <span className="font-mono text-[11px] font-semibold uppercase tracking-wider">
                  Workspace Tier Activated
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPlanModal(null)}
                className="text-[#4B4F5C] hover:text-[#111216]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <h3 className="mt-3 text-[22px] font-bold text-[#111216]">
              {selectedPlanModal} Plan Selected
            </h3>
            <p className="mt-2 text-[13.5px] leading-relaxed text-[#4B4F5C]">
              Your local session is now set to <strong className="text-[#111216]">{selectedPlanModal}</strong>. Enter the Lead Studio to run a live search and export Excel/CSV sheets.
            </p>
            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setSelectedPlanModal(null)}
                className="rounded-lg border border-[#E4E1D8] px-4 py-2 text-[13px] font-medium text-[#4B4F5C] hover:text-[#111216]"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => router.push("/workspace")}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-[13px] font-bold text-white hover:bg-emerald-700"
              >
                <Sparkles className="h-4 w-4" />
                Enter Lead Studio
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

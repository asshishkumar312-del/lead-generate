"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  CalendarClock,
  Check,
  ChevronDown,
  Download,
  FileSpreadsheet,
  Globe,
  Kanban,
  Layers,
  MapPin,
  MessageCircle,
  Search,
  ShieldCheck,
  Sparkles,
  X,
  Zap,
} from "lucide-react";
import { getAuthToken, getSampleExportUrl, selectUserPlan } from "@/lib/api";
import type { PlanId } from "@/lib/types";
import { HowItWorksVideoPlayer } from "./HowItWorksVideoPlayer";
import { GLOBE_NODES, InteractiveGlobe3D } from "./InteractiveGlobe3D";
import { SpotlightCard } from "./SpotlightCard";

const MARQUEE_ITEMS = [
  "12+ LOCAL INDUSTRIES",
  "VERIFIED PHONES & EMAILS",
  "READY-TO-SEND WHATSAPP",
  "3-DAY FOLLOW-UP MESSAGES",
  "VISUAL PIPELINE BOARD",
  "CLEAN EXCEL DOWNLOADS",
  "WORKS IN 150+ COUNTRIES",
  "ZERO TECH SKILLS NEEDED",
];

const SIMPLE_STEPS = [
  {
    step: "01",
    title: "Pick who you want to sell to",
    description:
      "Choose an industry (like Restaurants, Dental Clinics, or Salons), type any city or area, and write a one-line note about your offer.",
    icon: Search,
    accent: "text-emerald-700 bg-emerald-50 border-emerald-200",
  },
  {
    step: "02",
    title: "Get verified contacts & buying clues",
    description:
      "Vantage gathers listed phone numbers, emails, WhatsApp links, and social pages — and spots easy wins like missing booking buttons.",
    icon: Sparkles,
    accent: "text-blue-700 bg-blue-50 border-blue-200",
  },
  {
    step: "03",
    title: "Export Excel or message in 1 click",
    description:
      "Download a neat Excel file, track deals on your visual Pipeline Board, or open WhatsApp & Email pre-filled with a custom 3-day follow-up plan.",
    icon: MessageCircle,
    accent: "text-amber-700 bg-amber-50 border-amber-200",
  },
];

const PRICING_TIERS = [
  {
    name: "Starter",
    monthly: 29,
    annual: 23,
    tagline: "Great for freelancers, solo sellers, and local consultants.",
    leads: "500 verified business leads / mo",
    features: [
      "Fast contact lookup across 12+ industries",
      "Clean CSV spreadsheet exports",
      "International WhatsApp number formatting",
      "Ready-to-send Email & WhatsApp drafts",
    ],
    highlighted: false,
  },
  {
    name: "Growth",
    monthly: 79,
    annual: 63,
    tagline: "Built for agencies & small sales teams reaching new clients daily.",
    leads: "3,000 verified business leads / mo",
    features: [
      "Deep website contact & buying-clue checkup",
      "Formatted multi-tab Excel (.xlsx) downloads",
      "Visual Pipeline Board + 3-Day Follow-up sequences",
      "1-Click Deep-Scan & booking-gap filters",
    ],
    highlighted: true,
  },
  {
    name: "Agency Scale",
    monthly: 199,
    annual: 159,
    tagline: "For busy agencies running campaigns across multiple cities.",
    leads: "15,000 verified business leads / mo",
    features: [
      "High-volume multi-city campaign searches",
      "Unlimited saved workspaces & client lists",
      "Worldwide city verification & phone formatting",
      "Full team outreach playbooks & priority exports",
    ],
    highlighted: false,
  },
];

const FAQS = [
  {
    q: "Do I need any technical skills or setup to use Vantage?",
    a: "Not at all. If you can type a business type and a city name, you can use Vantage. Everything runs in your browser — just answer 3 quick questions, review your list of businesses, and click to message or download Excel.",
  },
  {
    q: "How does 1-Click WhatsApp & Email outreach work?",
    a: "Every business phone number is automatically formatted with its country code (+1, +44, +91, +971, etc.). Click any business in your list, pick Email or WhatsApp, choose a Day 1, Day 3, or Day 7 message, and click Send — it opens WhatsApp or your email app with the message already written.",
  },
  {
    q: "What comes inside the Excel (.xlsx) and CSV download?",
    a: "Your spreadsheet includes clean columns for Business Name, Category, Owner/Contact Name, Phone, WhatsApp-Ready Number, Email, Website, Social Links, Full Address, Lead Score, Buying Clues, Approach Tips, and custom Email & WhatsApp messages. Excel exports also include a Campaign Summary tab.",
  },
  {
    q: "What if a business is missing an email at first?",
    a: "Click any lead and hit the 'Deep-Scan Site' button inside the Outreach Studio. Vantage immediately checks the business's contact and about pages to pull any extra email addresses, WhatsApp links, and website clues in seconds.",
  },
  {
    q: "Can I search for businesses outside the United States?",
    a: "Yes. Vantage works worldwide across 150+ countries including India, the UK, UAE, Canada, Australia, Europe, and Singapore, and covers 12 built-in industries plus any custom business keyword you enter.",
  },
];

const COMPARISON_ROWS = [
  [
    "Finding local businesses",
    "Scrolling maps & copying names one by one",
    "Enter industry + city & get dozens at once",
  ],
  [
    "Getting emails & WhatsApp numbers",
    "Opening 40 websites by hand",
    "Phones, emails & socials gathered automatically",
  ],
  [
    "Organizing your list",
    "Messy copy-pasted spreadsheets",
    "Spreadsheet, Pipeline Board, Map & clean .XLSX",
  ],
  [
    "Writing the first message",
    "Sending identical, ignored copy-paste pitches",
    "Custom pitch + 3-day follow-up plan per lead",
  ],
  [
    "Reaching out",
    "Typing numbers & formatting country codes manually",
    "1-Click WhatsApp & Email launch with status tracking",
  ],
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

  async function handleActivatePlan(planName: string) {
    const planMap: Record<string, PlanId> = {
      Starter: "starter",
      Growth: "growth",
      "Agency Scale": "agency_scale",
    };
    const planId = planMap[planName] || "starter";
    if (!getAuthToken()) {
      router.push(`/register?next=${encodeURIComponent("/pricing")}`);
      return;
    }
    try {
      await selectUserPlan(planId, annualBilling ? "annual" : "monthly");
      setSelectedPlanModal(planName);
    } catch {
      router.push("/pricing");
    }
  }

  return (
    <div className="relative overflow-hidden bg-[#FAF9F5]">
      {/* HERO SECTION */}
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
                Built for Business Owners, Agencies &amp; Sales Teams
              </span>
            </div>

            <h1 className="mt-6 text-[40px] font-extrabold leading-[1.06] tracking-[-0.035em] text-[#111216] sm:text-[54px] xl:text-[60px]">
              Find real business customers in any city —{" "}
              <span className="font-serif italic font-normal text-emerald-700">
                ready to message
              </span>{" "}
              in seconds.
            </h1>

            <p className="mt-5 max-w-xl text-[15.5px] leading-[1.65] text-[#4B4F5C] sm:text-[17px]">
              Pick who you sell to (like Restaurants, Clinics, or Salons), choose any city, and get verified phone numbers, emails, Excel downloads, and 1-click WhatsApp &amp; Email messages — zero tech skills required.
            </p>

            {/* HERO QUICK-LAUNCH SEARCH BAR */}
            <form
              onSubmit={handleQuickLaunch}
              className="mt-8 rounded-2xl border border-[#DFDCD2] bg-white p-2 shadow-[0_20px_44px_-18px_rgba(17,18,22,0.14)] focus-within:border-emerald-600 focus-within:ring-4 focus-within:ring-emerald-500/10"
            >
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                <div className="sm:col-span-4">
                  <label className="block px-2.5 pt-1 font-mono text-[9.5px] font-semibold uppercase tracking-wider text-[#7C8190]">
                    Who Do You Sell To?
                  </label>
                  <select
                    value={quickCategory}
                    onChange={(e) => setQuickCategory(e.target.value)}
                    aria-label="Target business category"
                    className="w-full bg-transparent px-2.5 pb-1.5 text-[13px] font-semibold text-[#111216] outline-none"
                  >
                    <option value="restaurants">Restaurants</option>
                    <option value="cafes">Cafes &amp; Bakeries</option>
                    <option value="dental_medical">Dental &amp; Medical</option>
                    <option value="salons_spas">Salons &amp; Spas</option>
                    <option value="hotels">Hotels &amp; Stays</option>
                    <option value="fitness">Gyms &amp; Fitness</option>
                    <option value="real_estate">Real Estate</option>
                    <option value="auto_repair">Auto Repair</option>
                    <option value="law_accounting">Law &amp; Accounting</option>
                    <option value="retail">Retail &amp; Boutiques</option>
                    <option value="education">Schools &amp; Coaching</option>
                    <option value="events">Events &amp; Catering</option>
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
                    <Search className="h-4 w-4" />
                    Find My Leads
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </form>

            <div className="mt-7 flex flex-wrap items-center gap-4 border-t border-[#E4E1D8] pt-6 sm:gap-6">
              <div>
                <span className="block font-mono text-[18px] font-bold text-[#111216] sm:text-[20px]">
                  12+ Industries
                </span>
                <span className="text-[11.5px] text-[#4B4F5C] sm:text-[12px]">
                  Or Any Custom Business Type
                </span>
              </div>
              <div className="hidden h-7 w-px bg-[#E4E1D8] sm:block" />
              <div>
                <span className="block font-mono text-[18px] font-bold text-emerald-700 sm:text-[20px]">
                  Excel &amp; CSV
                </span>
                <span className="text-[11.5px] text-[#4B4F5C] sm:text-[12px]">
                  Ready-to-Open Sheets
                </span>
              </div>
              <div className="hidden h-7 w-px bg-[#E4E1D8] sm:block" />
              <div>
                <span className="block font-mono text-[18px] font-bold text-blue-700 sm:text-[20px]">
                  1-Click Send
                </span>
                <span className="text-[11.5px] text-[#4B4F5C] sm:text-[12px]">
                  WhatsApp, Email &amp; Pipeline
                </span>
              </div>
              <a
                href={getSampleExportUrl()}
                download
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#DFDCD2] bg-white px-3.5 py-2.5 text-[12px] font-semibold text-[#111216] shadow-xs transition-colors hover:border-emerald-600 hover:text-emerald-700 sm:ml-auto sm:w-auto sm:py-2"
              >
                <Download className="h-3.5 w-3.5 text-emerald-600" />
                Download Sample Excel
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

      {/* PLAIN-ENGLISH 3-STEP HOW IT WORKS FOR BUSINESS OWNERS */}
      <section className="mx-auto max-w-[1320px] px-4 pt-16 pb-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-700">
              How It Works in 3 Simple Steps
            </span>
            <h2 className="mt-2 text-[30px] font-extrabold tracking-[-0.03em] text-[#111216] sm:text-[40px]">
              From blank screen to{" "}
              <span className="font-serif italic font-normal text-emerald-700">
                booked customer calls
              </span>{" "}
              in 2 minutes.
            </h2>
          </div>
          <Link
            href="/workspace"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#111216] px-4 py-2.5 text-[13px] font-semibold text-white transition-colors hover:bg-emerald-700"
          >
            Try It Free Now
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
          {SIMPLE_STEPS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="paper-card relative flex flex-col justify-between rounded-2xl p-6"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span
                      className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border ${item.accent}`}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="font-mono text-[12px] font-bold text-[#7C8190]">
                      STEP {item.step}
                    </span>
                  </div>
                  <h3 className="mt-5 text-[19px] font-bold text-[#111216]">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-[14px] leading-relaxed text-[#4B4F5C]">
                    {item.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* INTERACTIVE HOW-IT-WORKS VIDEO WALKTHROUGH FOR BUSINESSES */}
      <HowItWorksVideoPlayer />

      {/* CAPABILITIES BENTO GRID (NON-TECH BUSINESS LANGUAGE) */}
      <section className="mx-auto max-w-[1320px] px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-blue-700">
              Everything Inside Vantage
            </span>
            <h2 className="mt-2 text-[30px] font-extrabold tracking-[-0.03em] text-[#111216] sm:text-[40px]">
              Built so anyone can win{" "}
              <span className="font-serif italic font-normal text-blue-700">
                local business clients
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
                    <Sparkles className="h-4 w-4" />
                    Smart Contact Finder
                  </span>
                  <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-800">
                    WEBSITE CHECKUP
                  </span>
                </div>
                <h3 className="mt-4 text-[22px] font-bold text-[#111216]">
                  Collects direct emails, WhatsApp links, and website opportunities for you.
                </h3>
                <p className="mt-2 text-[14px] leading-relaxed text-[#4B4F5C]">
                  Vantage checks business pages automatically to find real emails, owner names, and Instagram/Facebook handles — plus easy selling points like missing online booking or outdated sites. Need more detail? Hit <strong>Deep-Scan Site</strong> on any lead.
                </p>
                <div className="mt-5 flex flex-wrap gap-2 font-mono text-[11px]">
                  <span className="rounded-lg border border-[#E4E1D8] bg-[#FAF9F5] px-2.5 py-1.5 text-emerald-800">
                    ✓ Emails &amp; WhatsApp links
                  </span>
                  <span className="rounded-lg border border-[#E4E1D8] bg-[#FAF9F5] px-2.5 py-1.5 text-blue-800">
                    ✓ Social media links
                  </span>
                  <span className="rounded-lg border border-[#E4E1D8] bg-[#FAF9F5] px-2.5 py-1.5 text-amber-800">
                    ✓ Buying clues spotted
                  </span>
                </div>
              </div>
              <div className="relative min-h-[220px] overflow-hidden border-t border-[#E4E1D8] sm:col-span-5 sm:border-l sm:border-t-0">
                <img
                  src="/images/light-team.jpg"
                  alt="Sales team using Vantage together"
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
              <MapPin className="h-4 w-4" />
              City &amp; Dial-Code Check
            </span>
            <h3 className="mt-4 text-[22px] font-bold text-[#111216]">
              Confirms the exact neighborhood and formats WhatsApp numbers automatically.
            </h3>
            <p className="mt-2 text-[14px] leading-relaxed text-[#4B4F5C]">
              Before searching, Vantage double-checks your city, area, and distance radius — and cleans up every phone number with the right international prefix so WhatsApp works in one tap.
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
              <Kanban className="h-4 w-4" />
              Sheet + Pipeline Board + Excel
            </span>
            <h3 className="mt-4 text-[22px] font-bold text-[#111216]">
              View your leads as a Spreadsheet, Kanban Board, Map, or Excel File.
            </h3>
            <p className="mt-2 text-[14px] leading-relaxed text-[#4B4F5C]">
              Move prospects across <strong>New Leads → Qualified → Contacted → Replied</strong>, filter by your highest-scoring targets, or export a polished Excel (.xlsx) workbook with one click.
            </p>
            <div className="mt-4 flex flex-wrap gap-2 text-[11.5px] font-semibold text-[#4B4F5C]">
              <span className="inline-flex items-center gap-1 rounded-md border border-[#E4E1D8] bg-[#FAF9F5] px-2.5 py-1">
                <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
                Excel &amp; CSV
              </span>
              <span className="inline-flex items-center gap-1 rounded-md border border-[#E4E1D8] bg-[#FAF9F5] px-2.5 py-1">
                <Kanban className="h-3.5 w-3.5 text-blue-700" />
                Visual Pipeline
              </span>
            </div>
          </SpotlightCard>

          <SpotlightCard className="group overflow-hidden p-0 md:col-span-7">
            <div className="grid h-full grid-cols-1 sm:grid-cols-12">
              <div className="p-7 sm:col-span-7">
                <span className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase text-emerald-700">
                  <CalendarClock className="h-4 w-4" />
                  1-Click Messaging + 3-Day Follow-Ups
                </span>
                <h3 className="mt-4 text-[22px] font-bold text-[#111216]">
                  Never stare at a blank screen — send tailored Day 1, Day 3 &amp; Day 7 messages.
                </h3>
                <p className="mt-2 text-[14px] leading-relaxed text-[#4B4F5C]">
                  Click any business row to see &ldquo;How to Approach&rdquo; advice plus a 3-step follow-up sequence for both WhatsApp and Email. Switch tones anytime, click Send, and Vantage marks them contacted automatically.
                </p>
              </div>
              <div className="relative min-h-[220px] overflow-hidden border-t border-[#E4E1D8] sm:col-span-5 sm:border-l sm:border-t-0">
                <img
                  src="/images/light-restaurants.jpg"
                  alt="Modern cafe and restaurant customer"
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
              </div>
            </div>
          </SpotlightCard>
        </div>
      </section>

      {/* WHO USES VANTAGE */}
      <section className="mx-auto max-w-[1320px] px-4 py-16 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-700">
              Who Uses Vantage
            </span>
            <h2 className="mt-2 text-[30px] font-extrabold tracking-[-0.03em] text-[#111216] sm:text-[40px]">
              Ready-made playbooks for every{" "}
              <span className="font-serif italic font-normal text-emerald-700">
                type of business
              </span>
              .
            </h2>
          </div>
          <Link
            href="/workspace"
            className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[#111216] hover:text-emerald-700"
          >
            Explore all 12+ industries <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {[
            {
              title: "Restaurants, Cafes & Hotels",
              tag: "POPULAR EXAMPLE",
              pitch:
                "Great if you sell online menus, table booking tools, delivery supplies, or restaurant marketing.",
              img: "/images/light-restaurants.jpg",
              href: "/workspace?preset=austin-restaurants",
            },
            {
              title: "Dental, Medical & Beauty Clinics",
              tag: "HIGH VALUE CLIENTS",
              pitch:
                "Ideal for offering appointment reminders, local ads, new websites, or clinic equipment.",
              img: "/images/light-clinics.jpg",
              href: "/workspace?preset=london-dental",
            },
            {
              title: "Agencies, Freelancers & Suppliers",
              tag: "EXCEL + WHATSAPP",
              pitch:
                "Spot businesses without a website, download clean Excel sheets, and message owners in 1 click.",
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
                  <h3 className="text-[18px] font-bold text-[#111216] transition-colors group-hover:text-emerald-700">
                    {card.title}
                  </h3>
                  <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#4B4F5C]">
                    {card.pitch}
                  </p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1.5 font-mono text-[11.5px] font-semibold text-[#111216]">
                  Try Example Search{" "}
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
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
            Save Hours Every Week
          </span>
          <h2 className="mt-2 text-[30px] font-extrabold tracking-[-0.03em] text-[#111216] sm:text-[40px]">
            Stop spending afternoons copying phone numbers into spreadsheets.
          </h2>
        </div>

        <div className="paper-card mt-8 overflow-hidden rounded-2xl">
          <div className="hidden border-b border-[#E4E1D8] bg-[#FAF9F5] px-5 py-3.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#7C8190] sm:grid sm:grid-cols-3">
            <span>What You Need</span>
            <span>The Old Manual Way</span>
            <span className="text-emerald-700">With Vantage</span>
          </div>
          {COMPARISON_ROWS.map(([label, manual, vantage]) => (
            <div
              key={label}
              className="grid grid-cols-1 gap-2 border-b border-[#ECE9E0] px-5 py-4 text-[13.5px] last:border-b-0 sm:grid-cols-3 sm:items-center"
            >
              <span className="font-bold text-[#111216] sm:font-semibold">{label}</span>
              <span className="text-[12.5px] text-[#7C8190] sm:text-[13.5px]">
                <span className="mr-1 font-semibold sm:hidden">Old way:</span>
                {manual}
              </span>
              <span className="inline-flex items-center gap-2 font-semibold text-emerald-700">
                <Check className="h-4 w-4 shrink-0" />
                {vantage}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* SOCIAL PROOF */}
      <section className="border-y border-[#E4E1D8] bg-white py-16">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {[
              {
                initials: "MR",
                name: "Marcus Reid",
                role: "Founder · Local Web Studio",
                quote:
                  "Filtering for restaurants without a booking link gave us 34 Austin prospects in two minutes — and the built-in WhatsApp message booked 6 calls that afternoon.",
              },
              {
                initials: "AK",
                name: "Ananya Kapoor",
                role: "Owner · Clinic Marketing Agency",
                quote:
                  "I don't know coding at all, and I had an Excel file with clinic phone numbers, emails, and custom pitches ready before my morning coffee finished.",
              },
              {
                initials: "DL",
                name: "Daniel Lindqvist",
                role: "Sales Director · Wholesale Supply",
                quote:
                  "The Pipeline Board and 3-day follow-up messages keep our whole sales team organized without needing a complicated CRM.",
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
            Simple Pricing
          </span>
          <h2 className="mt-2 text-[34px] font-extrabold tracking-[-0.03em] text-[#111216] sm:text-[44px]">
            Plans that pay for themselves on{" "}
            <span className="font-serif italic font-normal text-emerald-700">
              your very first customer
            </span>
            .
          </h2>
          <p className="mt-3 text-[15.5px] text-[#4B4F5C]">
            Choose a plan to start finding customers right away, or see how many deals you can close with our ROI calculator.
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
                  Choose {tier.name}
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
            Calculate Your Monthly ROI →
          </Link>
        </div>
      </section>

      {/* FAQ ACCORDION */}
      <section className="mx-auto max-w-[920px] px-4 pb-20 sm:px-6 lg:px-8">
        <div className="text-center">
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-blue-700">
            Questions &amp; Answers
          </span>
          <h2 className="mt-2 text-[28px] font-extrabold tracking-[-0.03em] text-[#111216] sm:text-[36px]">
            Quick answers before you start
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
            Ready to get your first{" "}
            <span className="font-serif italic font-normal text-emerald-700">
              list of customers
            </span>
            ?
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-[15.5px] text-[#4B4F5C]">
            Pick an industry and a city, download your Excel sheet, and reach out to business owners on WhatsApp or Email in minutes.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
            <Link
              href="/workspace"
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3.5 text-[14.5px] font-bold text-white shadow-sm transition-all hover:bg-emerald-700"
            >
              <Zap className="h-4 w-4" />
              Find My Leads Now
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/runs/339908533f"
              className="inline-flex items-center gap-2 rounded-xl border border-[#E4E1D8] bg-[#FAF9F5] px-5 py-3.5 text-[14.5px] font-semibold text-[#111216] hover:border-[#111216]"
            >
              See a Real Sample Sheet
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
              Vantage
            </span>
            <span className="font-mono text-[11px] text-[#7C8190]">
              · Simple business lead finder &amp; outreach studio
            </span>
          </div>
          <div className="flex items-center gap-5 text-[12.5px] text-[#4B4F5C]">
            <Link href="/workspace" className="hover:text-[#111216]">
              Find Leads
            </Link>
            <Link href="/runs" className="hover:text-[#111216]">
              Saved Lists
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
                  Plan Ready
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
              Your session is now set to <strong className="text-[#111216]">{selectedPlanModal}</strong>. Open the Lead Studio to search any city and download your Excel sheet.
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
                Start Finding Leads
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

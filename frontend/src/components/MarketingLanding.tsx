"use client";

import Link from "next/link";
import { FAQS } from "@/lib/faqs";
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
  Kanban,
  MapPin,
  MessageCircle,
  Search,
  Sparkles,
  X,
  Zap,
} from "lucide-react";
import { getSampleExportUrl } from "@/lib/api";
import { CreditPacks } from "./CreditPacks";
import { HowItWorksVideoPlayer } from "./HowItWorksVideoPlayer";
import { GLOBE_NODES, InteractiveGlobe3D } from "./InteractiveGlobe3D";
import { SpotlightCard } from "./SpotlightCard";

const MARQUEE_ITEMS = [
  "12+ LOCAL INDUSTRIES",
  "PUBLIC PHONES & EMAILS",
  "READY-TO-SEND WHATSAPP",
  "3-DAY FOLLOW-UP MESSAGES",
  "VISUAL PIPELINE BOARD",
  "CLEAN EXCEL DOWNLOADS",
  "WORKS WORLDWIDE",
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
    title: "Get public contacts & buying clues",
    description:
      "Toolyconvert Leads gathers listed phone numbers, emails, WhatsApp links, and social pages — and spots easy wins like missing booking buttons.",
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
              Pick who you sell to (like Restaurants, Clinics, or Salons), choose any city, and get public phone numbers, emails, Excel downloads, and 1-click WhatsApp &amp; Email messages — zero tech skills required.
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
              Everything Inside Toolyconvert Leads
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
                  Toolyconvert Leads checks business pages automatically to find real emails, owner names, and Instagram/Facebook handles — plus easy selling points like missing online booking or outdated sites. Need more detail? Hit <strong>Deep-Scan Site</strong> on any lead.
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
                  alt="Sales team using Toolyconvert Leads together"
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
              Before searching, Toolyconvert Leads double-checks your city, area, and distance radius — and cleans up every phone number with the right international prefix so WhatsApp works in one tap.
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
                  Click any business row to see &ldquo;How to Approach&rdquo; advice plus a 3-step follow-up sequence for both WhatsApp and Email. Switch tones anytime, click Send, and Toolyconvert Leads marks them contacted automatically.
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

      {/* WHO USES IT */}
      <section className="mx-auto max-w-[1320px] px-4 py-16 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-700">
              Who Uses Toolyconvert Leads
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
            <span className="text-emerald-700">With Toolyconvert Leads</span>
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

      {/* PRICING */}
      <section id="pricing" className="mx-auto max-w-[1320px] px-4 py-20 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-700">
            Simple pricing
          </span>
          <h2 className="mt-2 text-[34px] font-extrabold tracking-[-0.03em] text-[#111216] sm:text-[44px]">
            Pay once for{" "}
            <span className="font-serif italic font-normal text-emerald-700">new clients</span>, not every month.
          </h2>
          <p className="mt-3 text-[15.5px] text-[#4B4F5C]">
            One credit is one business with its full contact details. Try a search free, sign up for 25 free credits,
            then top up only when you need more.
          </p>
        </div>
        <div className="mt-10">
          <CreditPacks onPurchased={() => router.push("/workspace")} />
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


    </div>
  );
}

"use client";

import Link from "next/link";
import { FAQS } from "@/lib/faqs";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Check,
  ChevronDown,
  FileSpreadsheet,
  Kanban,
  MessageCircle,
  Search,
  Sparkles,
} from "lucide-react";
import { getSampleExportUrl } from "@/lib/api";
import { CreditPacks } from "./CreditPacks";
import { ProductTour } from "./ProductTour";
import { HowItWorksVideoPlayer } from "./HowItWorksVideoPlayer";
import { GLOBE_NODES, InteractiveGlobe3D } from "./InteractiveGlobe3D";
import { SpotlightCard } from "./SpotlightCard";

const SIMPLE_STEPS = [
  {
    step: "01",
    title: "Pick who you want to sell to",
    description:
      "Pick a business type, such as restaurants or dental clinics, type a city, and say what you offer.",
    icon: Search,
    accent: "text-emerald-700 bg-emerald-50 border-emerald-200",
  },
  {
    step: "02",
    title: "Get their public contacts",
    description:
      "We collect the phone numbers, emails and social pages that businesses publish, and note things you can help with, like a missing website.",
    icon: Sparkles,
    accent: "text-emerald-700 bg-emerald-50 border-emerald-200",
  },
  {
    step: "03",
    title: "Download or send a message",
    description:
      "Download the list for Excel, or open WhatsApp or email with the message already written.",
    icon: MessageCircle,
    accent: "text-emerald-700 bg-emerald-50 border-emerald-200",
  },
];



const COMPARISON_ROWS = [
  [
    "Finding local businesses",
    "Scroll a map and copy names one by one",
    "Type a business and a city once",
  ],
  [
    "Getting emails and phone numbers",
    "Open each website by hand",
    "Collected for you from public pages",
  ],
  [
    "Keeping the list in order",
    "Copy and paste into a spreadsheet",
    "Table, board and map, with CSV and Excel",
  ],
  [
    "Knowing what to offer",
    "Open every website and look for problems",
    "Each website checked, with a service to offer",
  ],
  [
    "Remembering to follow up",
    "Notes in different places",
    "Reminders for who is late and who is due today",
  ],
  [
    "Writing the first message",
    "Send everyone the same text",
    "A message and two follow-ups for each business",
  ],
  [
    "Reaching out",
    "Type numbers and country codes",
    "Opens in your WhatsApp or email app",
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
      <section className="relative border-b border-[#E4E1D8] pt-8 pb-12 sm:pt-12 lg:pb-16">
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
            <h1 className="text-balance text-[36px] font-extrabold leading-[1.1] tracking-[-0.03em] text-[#111216] sm:text-[52px] xl:text-[58px]">
              Find businesses to sell to, in any city
            </h1>

            <p className="mt-5 max-w-xl text-[16px] leading-[1.65] text-[#4B4F5C] sm:text-[17px]">
              Get their public phone numbers and emails, see what each one is missing, and write to them with a message
              that fits.
            </p>

            {/* HERO QUICK-LAUNCH SEARCH BAR */}
            <form
              onSubmit={handleQuickLaunch}
              className="mt-8 rounded-2xl border border-[#DFDCD2] bg-white p-2 shadow-[0_20px_44px_-18px_rgba(17,18,22,0.14)] focus-within:border-emerald-600 focus-within:ring-4 focus-within:ring-emerald-500/10"
            >
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                <div className="sm:col-span-4">
                  <label className="block px-2.5 pt-1 text-[12px] font-semibold text-[#5F6472]">
                    Business type
                  </label>
                  <select
                    value={quickCategory}
                    onChange={(e) => setQuickCategory(e.target.value)}
                    aria-label="Business type"
                    className="h-9 w-full bg-transparent px-2.5 text-[16px] sm:text-[15px] font-semibold text-[#111216] outline-none"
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
                  <label className="block px-2.5 pt-1 text-[12px] font-semibold text-[#5F6472]">
                    City and country
                  </label>
                  <div className="flex items-center gap-1 px-2.5">
                    <input
                      type="text"
                      value={quickCity}
                      onChange={(e) => setQuickCity(e.target.value)}
                      placeholder="City"
                      aria-label="City"
                      className="h-9 w-1/2 min-w-0 bg-transparent text-[16px] sm:text-[15px] font-semibold text-[#111216] outline-none placeholder:text-[#5F6472]"
                    />
                    <span className="text-[#D5D1C5]">/</span>
                    <input
                      type="text"
                      value={quickCountry}
                      onChange={(e) => setQuickCountry(e.target.value)}
                      placeholder="Country"
                      aria-label="Country"
                      className="h-9 w-1/2 min-w-0 bg-transparent text-[16px] sm:text-[15px] text-[#4B4F5C] outline-none placeholder:text-[#5F6472]"
                    />
                  </div>
                </div>

                <div className="sm:col-span-4">
                  <button
                    type="submit"
                    className="flex h-full w-full items-center justify-center gap-2 min-h-12 rounded-xl bg-emerald-700 px-4 py-3 text-[16px] font-bold text-white transition-colors hover:bg-emerald-800"
                  >
                    <Search className="h-4 w-4" />
                    Find leads
                  </button>
                </div>
              </div>
            </form>

            <p className="mt-4 text-[15px] text-[#4B4F5C]">
              Your first search is free and needs no account. After that, credit packs start at $5, with no subscription.
            </p>
            <p className="mt-1 text-[15px] text-[#4B4F5C]">
              See a sample file first:{" "}
              <a href={getSampleExportUrl("xlsx")} download className="inline-block py-1 font-semibold text-emerald-700 underline underline-offset-2">
                Excel
              </a>{" "}
              or{" "}
              <a href={getSampleExportUrl("csv")} download className="inline-block py-1 font-semibold text-emerald-700 underline underline-offset-2">
                CSV
              </a>
            </p>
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

      {/* THE REAL APP */}
      <section className="mx-auto max-w-[1320px] px-4 pt-12 sm:px-6 sm:pt-16 lg:px-8">
        <h2 className="text-[26px] font-extrabold leading-tight tracking-[-0.03em] text-[#111216] sm:text-[40px]">
          From finding a business to winning it
        </h2>
        <p className="mb-6 mt-2 max-w-2xl text-[16px] leading-relaxed text-[#4B4F5C]">
          A map gives you names. This shows who needs your help, what to say, and who to call back.
        </p>
        <ProductTour />
      </section>

      {/* PLAIN-ENGLISH 3-STEP HOW IT WORKS FOR BUSINESS OWNERS */}
      <section className="mx-auto max-w-[1320px] px-4 pt-12 pb-4 sm:px-6 sm:pt-16 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <h2 className="text-[26px] font-extrabold leading-tight tracking-[-0.03em] text-[#111216] sm:text-[40px]">
              How it works
            </h2>
          </div>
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
                    <span className="text-[13px] font-bold text-[#5F6472]">
                      Step {Number(item.step)}
                    </span>
                  </div>
                  <h3 className="mt-5 text-[19px] font-bold text-[#111216]">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-[#4B4F5C]">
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
            <h2 className="text-[26px] font-extrabold leading-tight tracking-[-0.03em] text-[#111216] sm:text-[40px]">
              What you can do with a list
            </h2>
          </div>
          <Link
            href="/workspace"
            className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-emerald-700 hover:text-emerald-800"
          >
            Find leads <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
          <SpotlightCard className="group overflow-hidden p-0 md:col-span-7">
            <div className="grid h-full grid-cols-1 sm:grid-cols-12">
              <div className="p-5 sm:p-7 sm:col-span-7">
                <h3 className="text-[20px] leading-snug sm:text-[22px] font-bold text-[#111216]">
                  See who to contact and why
                </h3>
                <p className="mt-2 text-[15px] leading-relaxed text-[#4B4F5C]">
                  We read the public pages of each business for emails, owner names and social profiles. We also note what is missing, such as online booking, so you know what to offer.
                </p>
                <div className="mt-5 flex flex-wrap gap-2 text-[12px]">
                  <span className="rounded-lg border border-[#E4E1D8] bg-[#FAF9F5] px-2.5 py-1.5 text-[#3C404B]">
                    Emails &amp; WhatsApp links
                  </span>
                  <span className="rounded-lg border border-[#E4E1D8] bg-[#FAF9F5] px-2.5 py-1.5 text-[#3C404B]">
                    Social media links
                  </span>
                  <span className="rounded-lg border border-[#E4E1D8] bg-[#FAF9F5] px-2.5 py-1.5 text-[#3C404B]">
                    What is missing
                  </span>
                </div>
              </div>
              <div className="relative min-h-[220px] overflow-hidden border-t border-[#E4E1D8] sm:col-span-5 sm:border-l sm:border-t-0">
                <img
                  src="/images/light-team.jpg"
                  alt="A small team planning together at a table"
                  className="h-full w-full object-cover"
                />
              </div>
            </div>
          </SpotlightCard>

          <SpotlightCard
            className="p-5 sm:p-7 md:col-span-5"
            spotlightColor="rgba(37, 99, 235, 0.08)"
          >
            <h3 className="text-[20px] leading-snug sm:text-[22px] font-bold text-[#111216]">
              Phone numbers you can use
            </h3>
            <p className="mt-2 text-[15px] leading-relaxed text-[#4B4F5C]">
              Every number gets its country code, so it works from anywhere. Mobile numbers open in WhatsApp with one tap, and landlines are marked for a call.
            </p>
            <div className="mt-5 rounded-xl border border-[#E4E1D8] bg-[#FAF9F5] p-3.5 text-[12px] font-medium text-[#4B4F5C]">
              <dl className="space-y-1.5 text-[14px]">
                <div className="flex justify-between gap-3">
                  <dt>On the website</dt>
                  <dd className="text-[#111216]">(512) 555-0147</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt>In your list</dt>
                  <dd className="font-semibold text-emerald-700">+1 512-555-0147</dd>
                </div>
              </dl>
            </div>
          </SpotlightCard>

          <SpotlightCard
            className="p-5 sm:p-7 md:col-span-5"
            spotlightColor="rgba(217, 119, 6, 0.08)"
          >
            <h3 className="text-[20px] leading-snug sm:text-[22px] font-bold text-[#111216]">
              Work from a table, a board or a map
            </h3>
            <p className="mt-2 text-[15px] leading-relaxed text-[#4B4F5C]">
              Move each business from new to won, add notes and a follow-up date, and download the list as CSV or Excel.
            </p>
            <div className="mt-4 flex flex-wrap gap-2 text-[12px] font-semibold text-[#4B4F5C]">
              <span className="inline-flex items-center gap-1 rounded-md border border-[#E4E1D8] bg-[#FAF9F5] px-2.5 py-1">
                <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
                Excel &amp; CSV
              </span>
              <span className="inline-flex items-center gap-1 rounded-md border border-[#E4E1D8] bg-[#FAF9F5] px-2.5 py-1">
                <Kanban className="h-3.5 w-3.5 text-blue-700" />
                Status board
              </span>
            </div>
          </SpotlightCard>

          <SpotlightCard className="group overflow-hidden p-0 md:col-span-7">
            <div className="grid h-full grid-cols-1 sm:grid-cols-12">
              <div className="p-5 sm:p-7 sm:col-span-7">
                <h3 className="text-[20px] leading-snug sm:text-[22px] font-bold text-[#111216]">
                  First message and follow-ups, already written
                </h3>
                <p className="mt-2 text-[15px] leading-relaxed text-[#4B4F5C]">
                  Open a business to get a message for day 1, day 3 and day 7, for WhatsApp and email. Change the tone or edit the text. You send it yourself from your own account.
                </p>
              </div>
              <div className="relative min-h-[220px] overflow-hidden border-t border-[#E4E1D8] sm:col-span-5 sm:border-l sm:border-t-0">
                <img
                  src="/images/light-restaurants.jpg"
                  alt="A busy cafe"
                  className="h-full w-full object-cover"
                />
              </div>
            </div>
          </SpotlightCard>
        </div>
      </section>

      {/* WHO USES IT */}
      <section className="mx-auto max-w-[1320px] px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-[26px] font-extrabold leading-tight tracking-[-0.03em] text-[#111216] sm:text-[40px]">
              Try an example search
            </h2>
          </div>
          <Link
            href="/workspace"
            className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#111216] hover:text-emerald-700"
          >
            All business types <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {[
            {
              title: "Restaurants in Austin",
              pitch:
                "For online menus, table booking, supplies or marketing.",
              img: "/images/light-restaurants.jpg",
              href: "/workspace?preset=austin-restaurants",
            },
            {
              title: "Dentists in London",
              pitch:
                "For appointment reminders, websites, ads or equipment.",
              img: "/images/light-clinics.jpg",
              href: "/workspace?preset=london-dental",
            },
            {
              title: "Any other business",
              pitch:
                "Type your own, such as plumbers, gyms or schools.",
              img: "/images/light-team.jpg",
              href: "/workspace",
            },
          ].map((card) => (
            <Link
              key={card.title}
              href={card.href}
              className="paper-card group flex flex-col overflow-hidden rounded-2xl transition-colors hover:border-emerald-600"
            >
              <div className="relative h-44 overflow-hidden sm:h-52">
                <img
                  src={card.img}
                  alt={card.title}
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="flex flex-1 flex-col justify-between p-6">
                <div>
                  <h3 className="text-[18px] font-bold text-[#111216] transition-colors group-hover:text-emerald-700">
                    {card.title}
                  </h3>
                  <p className="mt-1.5 text-[15px] leading-relaxed text-[#4B4F5C]">
                    {card.pitch}
                  </p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1.5 text-[14px] font-semibold text-emerald-700">
                  Open this search
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* COMPARISON MATRIX */}
      <section className="mx-auto max-w-[1320px] px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <div className="max-w-2xl">
          <h2 className="text-[26px] font-extrabold leading-tight tracking-[-0.03em] text-[#111216] sm:text-[40px]">
            Compared with doing it by hand
          </h2>
        </div>

        <div className="paper-card mt-8 overflow-hidden rounded-2xl">
          <div className="hidden border-b border-[#E4E1D8] bg-[#FAF9F5] px-5 py-3.5 text-[12px] font-semibold text-[#5F6472] sm:grid sm:grid-cols-3">
            <span>Task</span>
            <span>By hand</span>
            <span className="text-emerald-700">With Toolyconvert Leads</span>
          </div>
          {COMPARISON_ROWS.map(([label, manual, ours]) => (
            <div
              key={label}
              className="grid grid-cols-1 gap-2 border-b border-[#ECE9E0] px-5 py-4 text-[14px] last:border-b-0 sm:grid-cols-3 sm:items-center"
            >
              <span className="font-bold text-[#111216] sm:font-semibold">{label}</span>
              <span className="text-[13px] text-[#5F6472] sm:text-[13.5px]">
                <span className="mr-1 font-semibold sm:hidden">By hand:</span>
                {manual}
              </span>
              <span className="inline-flex items-center gap-2 font-semibold text-emerald-700">
                <Check className="h-4 w-4 shrink-0" />
                {ours}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* PRICING */}
      <section id="pricing" className="mx-auto max-w-[1320px] px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-[28px] font-extrabold leading-tight tracking-[-0.03em] text-[#111216] sm:text-[44px]">
            Pay once, use it when you need it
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
          <h2 className="text-[28px] font-extrabold tracking-[-0.03em] text-[#111216] sm:text-[36px]">
            Questions and answers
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
                      <div className="border-t border-[#ECE9E0] px-6 py-4 text-[15px] leading-relaxed text-[#4B4F5C]">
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
      <section className="border-t border-[#E4E1D8] bg-white py-12 sm:py-16">
        <div className="mx-auto max-w-3xl px-4 text-center">
          <h2 className="text-[28px] font-extrabold leading-tight tracking-[-0.03em] text-[#111216] sm:text-[46px]">
            Find your first customers
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-[15.5px] text-[#4B4F5C]">
            The first search is free and needs no account.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
            <Link
              href="/workspace"
              className="inline-flex items-center gap-2 min-h-12 rounded-xl bg-emerald-700 px-6 text-[16px] font-bold text-white transition-colors hover:bg-emerald-800"
            >
              Find leads
            </Link>
            <a
              href={getSampleExportUrl("xlsx")}
              download
              className="inline-flex min-h-12 items-center rounded-xl border border-[#DFDCD2] bg-white px-5 text-[15px] font-semibold text-[#111216] hover:border-[#111216]"
            >
              Download the sample file
            </a>
          </div>
        </div>
      </section>


    </div>
  );
}

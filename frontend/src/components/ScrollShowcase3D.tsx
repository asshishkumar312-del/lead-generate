"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { AnimatePresence, motion, useScroll, useTransform } from "framer-motion";
import {
  ArrowRight,
  CheckCircle2,
  FileSpreadsheet,
  Globe,
  Mail,
  MapPin,
  MessageCircle,
  Search,
  Sparkles,
  Terminal,
} from "lucide-react";

const TABS = [
  { id: "crawl", step: "01", label: "Territory & Discovery", icon: Search },
  { id: "enrich", step: "02", label: "Live Enrichment", icon: Terminal },
  { id: "sheet", step: "03", label: "Excel / CSV Sheet", icon: FileSpreadsheet },
  { id: "outreach", step: "04", label: "WhatsApp & Email", icon: MessageCircle },
] as const;

type TabId = (typeof TABS)[number]["id"];

export function ScrollShowcase3D() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [activeTab, setActiveTab] = useState<TabId>("sheet");
  const [outreachChannel, setOutreachChannel] = useState<"whatsapp" | "email">("whatsapp");

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start end", "center center"],
  });

  const rotateX = useTransform(scrollYProgress, [0, 1], [14, 0]);
  const scale = useTransform(scrollYProgress, [0, 1], [0.94, 1]);
  const opacity = useTransform(scrollYProgress, [0, 0.3, 1], [0.6, 0.95, 1]);

  return (
    <section
      ref={containerRef}
      className="mx-auto max-w-[1320px] px-4 py-16 sm:px-6 lg:px-8"
      style={{ perspective: "1400px" }}
    >
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div className="max-w-2xl">
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-700">
            Interactive Workspace Preview
          </span>
          <h2 className="mt-2 text-[32px] font-extrabold leading-[1.08] tracking-[-0.03em] text-[#111216] sm:text-[42px]">
            Inspect the live{" "}
            <span className="font-serif italic font-normal text-emerald-700">
              prospecting workspace
            </span>{" "}
            before you start.
          </h2>
        </div>

        <div className="flex flex-wrap gap-1.5 rounded-2xl border border-[#E4E1D8] bg-white p-1.5 shadow-sm">
          {TABS.map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-[12.5px] font-semibold transition-all ${
                  active
                    ? "bg-[#111216] text-white shadow-sm"
                    : "text-[#4B4F5C] hover:bg-[#FAF9F5] hover:text-[#111216]"
                }`}
              >
                <span className="font-mono text-[10.5px] opacity-70">{t.step}</span>
                <t.icon className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <motion.div
        style={{
          rotateX,
          scale,
          opacity,
          transformStyle: "preserve-3d",
        }}
        className="mt-8"
      >
        <div className="paper-card overflow-hidden rounded-3xl">
          <div className="flex items-center justify-between border-b border-[#E4E1D8] bg-[#FAF9F5] px-5 py-3.5">
            <div className="flex items-center gap-3">
              <div className="flex gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#E57373]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#FBBF24]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#34D399]" />
              </div>
              <span className="rounded-md border border-[#E4E1D8] bg-white px-2.5 py-0.5 font-mono text-[11px] text-[#4B4F5C]">
                vantage.studio / runs / austin-restaurants
              </span>
            </div>
            <span className="hidden font-mono text-[11px] font-semibold text-emerald-700 sm:inline">
              ● 12/12 FOUND · READY TO EXPORT
            </span>
          </div>

          <div className="min-h-[380px] bg-white p-6 sm:p-8">
            <AnimatePresence mode="wait">
              {activeTab === "crawl" ? (
                <motion.div
                  key="crawl"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                  className="grid grid-cols-1 gap-6 lg:grid-cols-12"
                >
                  <div className="space-y-4 lg:col-span-5">
                    <span className="font-mono text-[11px] font-semibold uppercase text-emerald-700">
                      01 · Pre-Flight Territory Lock
                    </span>
                    <h3 className="text-[24px] font-bold text-[#111216]">
                      Verify any city or neighborhood before generating leads.
                    </h3>
                    <p className="text-[14px] leading-relaxed text-[#4B4F5C]">
                      Toolyconvert Leads verifies exact coordinates and international phone dial prefixes (`+1`, `+44`, `+91`, `+971`) automatically so every phone number works cleanly on WhatsApp.
                    </p>
                    <div className="space-y-2 pt-2 font-mono text-[12px]">
                      <div className="flex items-center justify-between rounded-lg border border-[#E4E1D8] bg-[#FAF9F5] px-3.5 py-2.5">
                        <span className="text-[#7C8190]">Niche</span>
                        <span className="font-semibold text-[#111216]">Restaurants &amp; Dining</span>
                      </div>
                      <div className="flex items-center justify-between rounded-lg border border-[#E4E1D8] bg-[#FAF9F5] px-3.5 py-2.5">
                        <span className="text-[#7C8190]">Territory</span>
                        <span className="font-semibold text-emerald-700">South Congress, Austin, US</span>
                      </div>
                      <div className="flex items-center justify-between rounded-lg border border-[#E4E1D8] bg-[#FAF9F5] px-3.5 py-2.5">
                        <span className="text-[#7C8190]">Radius &amp; Dial</span>
                        <span className="font-semibold text-blue-700">5 km · +1 Ready</span>
                      </div>
                    </div>
                  </div>

                  <div className="relative flex items-center justify-center overflow-hidden rounded-2xl border border-[#E4E1D8] bg-[#FAF9F5] p-8 lg:col-span-7">
                    <div className="light-grid absolute inset-0" />
                    <div className="relative flex flex-col items-center text-center">
                      <div className="relative flex h-40 w-40 items-center justify-center rounded-full border-2 border-emerald-500/35 bg-white shadow-sm">
                        <div className="h-28 w-28 animate-ping rounded-full bg-emerald-400/20" />
                        <MapPin className="absolute h-8 w-8 text-emerald-600" />
                      </div>
                      <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-4 py-1.5 font-mono text-[11.5px] font-semibold text-emerald-800">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        30.2385° N, -97.7505° W · 42 PUBLIC VENUES FOUND
                      </div>
                    </div>
                  </div>
                </motion.div>
              ) : activeTab === "enrich" ? (
                <motion.div
                  key="enrich"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono text-[11px] font-semibold uppercase text-blue-700">
                        02 · Multi-Source Waterfall &amp; Site Audit
                      </span>
                      <h3 className="mt-1 text-[22px] font-bold text-[#111216]">
                        Concurrent enrichment extracts live emails, owners &amp; website gaps.
                      </h3>
                    </div>
                    <span className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-1 font-mono text-[11px] font-semibold text-blue-800">
                      PARALLEL ENRICHMENT · LIVE
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                    {[
                      {
                        biz: "Bouldin Creek Cafe",
                        email: "info@bouldincreek.com",
                        signal: "No direct table booking detected",
                        score: 86,
                      },
                      {
                        biz: "Hoboken Pie",
                        email: "yo@hobokenpie.com",
                        signal: "HTTPS active · Direct phone listed",
                        score: 86,
                      },
                      {
                        biz: "Las Palomas Dining",
                        email: "info@laspalomasrestaurant.com",
                        signal: "Menu page parsed · Owner pitch ready",
                        score: 86,
                      },
                    ].map((card) => (
                      <div
                        key={card.biz}
                        className="rounded-2xl border border-[#E4E1D8] bg-[#FAF9F5] p-5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[11px] font-bold text-emerald-700">
                            SCORE {card.score}/100
                          </span>
                          <Globe className="h-3.5 w-3.5 text-[#7C8190]" />
                        </div>
                        <p className="mt-2 text-[16px] font-bold text-[#111216]">{card.biz}</p>
                        <p className="font-mono text-[11.5px] text-blue-700">{card.email}</p>
                        <div className="mt-4 rounded-lg border border-[#E4E1D8] bg-white px-3 py-2 text-[12px] text-[#4B4F5C]">
                          {card.signal}
                        </div>
                      </div>
                    ))}
                  </div>
                </motion.div>
              ) : activeTab === "sheet" ? (
                <motion.div
                  key="sheet"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono text-[11px] font-semibold uppercase text-emerald-700">
                        03 · Interactive Lead Sheet &amp; Styled .XLSX Export
                      </span>
                      <h3 className="mt-1 text-[22px] font-bold text-[#111216]">
                        Every business, phone, email, and personalized pitch organized cleanly.
                      </h3>
                    </div>
                    <Link
                      href="/runs/339908533f"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[12px] font-semibold text-emerald-800 hover:bg-emerald-100"
                    >
                      Open Real Austin Sheet <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>

                  <div className="overflow-hidden rounded-2xl border border-[#E4E1D8]">
                    <div className="grid grid-cols-5 border-b border-[#E4E1D8] bg-[#FAF9F5] px-4 py-2.5 font-mono text-[10.5px] font-semibold uppercase text-[#7C8190]">
                      <span>Business</span>
                      <span>WhatsApp</span>
                      <span>Email</span>
                      <span>Approach Strategy</span>
                      <span className="text-right">Score</span>
                    </div>
                    {[
                      [
                        "Bouldin Creek Cafe",
                        "+1-512-416-1601",
                        "info@bouldincreek.com",
                        "Lead with direct reservation gap",
                        "86",
                      ],
                      [
                        "Hoboken Pie",
                        "+1-512-477-4256",
                        "yo@hobokenpie.com",
                        "Open on WhatsApp + follow-up email",
                        "86",
                      ],
                      [
                        "Las Palomas Restaurant",
                        "+1-512-327-9889",
                        "info@laspalomasrestaurant.com",
                        "Highlight zero-commission ordering",
                        "86",
                      ],
                      [
                        "Soho Smile Studio",
                        "+44-20-7946-0821",
                        "appointments@sohosmile.co.uk",
                        "Address Dr. Hannah Bennett directly",
                        "92",
                      ],
                    ].map((row) => (
                      <div
                        key={row[0]}
                        className="grid grid-cols-5 items-center border-b border-[#ECE9E0] px-4 py-3 text-[12.5px] last:border-b-0 hover:bg-[#FAF9F5]"
                      >
                        <span className="font-semibold text-[#111216]">{row[0]}</span>
                        <span className="font-mono text-[11.5px] text-emerald-700">{row[1]}</span>
                        <span className="truncate font-mono text-[11.5px] text-blue-700">{row[2]}</span>
                        <span className="truncate text-[#4B4F5C]">{row[3]}</span>
                        <span className="text-right font-mono font-bold text-emerald-700">
                          {row[4]}
                        </span>
                      </div>
                    ))}
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="outreach"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                  className="grid grid-cols-1 gap-6 lg:grid-cols-12"
                >
                  <div className="space-y-4 lg:col-span-5">
                    <span className="font-mono text-[11px] font-semibold uppercase text-emerald-700">
                      04 · 1-Click Outreach Studio
                    </span>
                    <h3 className="text-[24px] font-bold text-[#111216]">
                      Click any row. Pick WhatsApp or Email. Send immediately.
                    </h3>
                    <p className="text-[14px] leading-relaxed text-[#4B4F5C]">
                      Switch message tone (Consultative, Casual, Ultra-Short), customize copy if needed, and launch directly in WhatsApp or your Mail client with automatic status tracking.
                    </p>
                    <div className="inline-flex rounded-xl border border-[#E4E1D8] bg-[#FAF9F5] p-1">
                      <button
                        type="button"
                        onClick={() => setOutreachChannel("whatsapp")}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-[12.5px] font-semibold ${
                          outreachChannel === "whatsapp"
                            ? "bg-emerald-600 text-white"
                            : "text-[#4B4F5C]"
                        }`}
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        WhatsApp
                      </button>
                      <button
                        type="button"
                        onClick={() => setOutreachChannel("email")}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-[12.5px] font-semibold ${
                          outreachChannel === "email"
                            ? "bg-blue-600 text-white"
                            : "text-[#4B4F5C]"
                        }`}
                      >
                        <Mail className="h-3.5 w-3.5" />
                        Email
                      </button>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-[#E4E1D8] bg-[#FAF9F5] p-6 lg:col-span-7">
                    <div className="flex items-center justify-between border-b border-[#E4E1D8] pb-3 font-mono text-[11px] text-[#4B4F5C]">
                      <span>
                        {outreachChannel === "whatsapp"
                          ? "TO: +1 512 416 1601"
                          : "TO: info@bouldincreek.com"}
                      </span>
                      <span className="font-semibold text-emerald-700">TONE: CONSULTATIVE</span>
                    </div>
                    <p className="mt-4 text-[14px] leading-relaxed text-[#111216]">
                      {outreachChannel === "whatsapp"
                        ? "Hi Bouldin Creek Cafe team, Alex from Northline Digital. I ran a quick local visibility check on your South Congress dining spot and spotted an immediate win around zero-commission table reservations. Would you like the 60-second summary?"
                        : "Subject: Quick reservation audit for Bouldin Creek Cafe\n\nHi Bouldin Creek Cafe team — I noticed your site doesn't expose a direct table reservation path right on the homepage. At Northline Digital, we help Austin restaurants capture direct bookings without third-party commissions. Worth a quick look?"}
                    </p>
                    <div className="mt-6 flex justify-end">
                      <Link
                        href="/workspace"
                        className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-[13px] font-bold text-white hover:bg-emerald-700"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        Try in Live Workspace
                      </Link>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </motion.div>
    </section>
  );
}

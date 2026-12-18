"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { CheckCircle2, FileSpreadsheet, MapPin, MessageCircle, Target } from "lucide-react";

const STORY_STEPS = [
  {
    num: "01",
    title: "Ask & Qualify First",
    headline: "Never pull irrelevant leads.",
    copy: "Before touching a single directory, Toolyconvert Leads validates your target industry, city, neighborhood, and exact sales pitch so every lead fits your ideal buyer.",
    badge: "Pre-Flight Validation",
    icon: Target,
  },
  {
    num: "02",
    title: "Verify Real Contacts",
    headline: "Phones, emails & decision-makers.",
    copy: "Our enrichment layer inspects live business websites to uncover public contact emails, owner names, and website gaps like missing reservation or booking flows.",
    badge: "Live Verification",
    icon: MapPin,
  },
  {
    num: "03",
    title: "Export Formatted Excel",
    headline: "Boardroom-ready .xlsx & CSV.",
    copy: "Download multi-sheet Excel workbooks with frozen headers, auto-filters, color-coded Lead Scores, clickable links, and a dedicated Campaign Summary tab.",
    badge: "Instant Workbook",
    icon: FileSpreadsheet,
  },
  {
    num: "04",
    title: "1-Click WhatsApp & Mail",
    headline: "Close faster from one studio.",
    copy: "Click any business row to switch tone (Consultative, Casual, Ultra-Short) and launch a pre-filled WhatsApp message or Email with automatic CRM logging.",
    badge: "Direct Outreach",
    icon: MessageCircle,
  },
];

export function StickyStorySection() {
  const [activeIdx, setActiveIdx] = useState(0);
  const current = STORY_STEPS[activeIdx];

  return (
    <section className="mx-auto max-w-[1320px] px-4 py-16 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
        {/* Scrolling Left Narrative */}
        <div className="space-y-6 lg:col-span-6">
          <div>
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-700">
              End-to-End Revenue Flow
            </span>
            <h2 className="mt-2 text-[30px] font-extrabold tracking-[-0.03em] text-[#111216] sm:text-[38px]">
              Built around how sales teams actually work.
            </h2>
          </div>

          <div className="space-y-4">
            {STORY_STEPS.map((st, idx) => {
              const isActive = activeIdx === idx;
              return (
                <motion.div
                  key={st.num}
                  onViewportEnter={() => setActiveIdx(idx)}
                  viewport={{ amount: 0.6 }}
                  onClick={() => setActiveIdx(idx)}
                  className={`cursor-pointer rounded-2xl border p-6 transition-all ${
                    isActive
                      ? "border-emerald-600 bg-white shadow-[0_18px_40px_-20px_rgba(5,150,105,0.2)]"
                      : "border-[#E4E1D8] bg-white/60 hover:bg-white"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] font-bold text-emerald-700">
                      {st.num} · {st.title.toUpperCase()}
                    </span>
                    <st.icon
                      className={`h-4 w-4 ${
                        isActive ? "text-emerald-600" : "text-[#7C8190]"
                      }`}
                    />
                  </div>
                  <h3 className="mt-2 text-[19px] font-bold text-[#111216]">
                    {st.headline}
                  </h3>
                  <p className="mt-1.5 text-[14px] leading-relaxed text-[#4B4F5C]">
                    {st.copy}
                  </p>
                </motion.div>
              );
            })}
          </div>
        </div>

        {/* Sticky Right Preview Card */}
        <div className="lg:col-span-6">
          <div className="paper-card sticky top-24 overflow-hidden rounded-3xl p-6 sm:p-8">
            <div className="flex items-center justify-between border-b border-[#ECE9E0] pb-4">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 font-mono text-[11px] font-semibold text-emerald-800">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {current.badge}
              </span>
              <span className="font-mono text-[11px] text-[#7C8190]">
                STAGE {current.num} / 04
              </span>
            </div>

            <div className="mt-6">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-sm">
                <current.icon className="h-6 w-6" />
              </div>
              <h3 className="mt-4 text-[24px] font-extrabold tracking-tight text-[#111216]">
                {current.headline}
              </h3>
              <p className="mt-2 text-[14.5px] leading-relaxed text-[#4B4F5C]">
                {current.copy}
              </p>

              <div className="mt-6 rounded-2xl border border-[#E4E1D8] bg-[#FAF9F5] p-5">
                <div className="flex items-center justify-between font-mono text-[11px] text-[#7C8190]">
                  <span>LIVE WORKSPACE OUTPUT</span>
                  <span className="font-semibold text-emerald-700">READY</span>
                </div>
                <div className="mt-3 space-y-2.5">
                  <div className="flex items-center justify-between rounded-xl bg-white px-3.5 py-2.5 text-[13px] shadow-xs">
                    <span className="font-semibold text-[#111216]">Bouldin Creek Cafe</span>
                    <span className="font-mono text-[11.5px] text-emerald-700">SCORE 86</span>
                  </div>
                  <div className="flex items-center justify-between rounded-xl bg-white px-3.5 py-2.5 text-[13px] shadow-xs">
                    <span className="font-semibold text-[#111216]">Hoboken Pie</span>
                    <span className="font-mono text-[11.5px] text-blue-700">yo@hobokenpie.com</span>
                  </div>
                  <div className="flex items-center justify-between rounded-xl bg-white px-3.5 py-2.5 text-[13px] shadow-xs">
                    <span className="font-semibold text-[#111216]">Las Palomas Dining</span>
                    <span className="font-mono text-[11.5px] text-emerald-700">+1 512 327 9889</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

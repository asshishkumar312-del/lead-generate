"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Mail,
  MapPin,
  MessageCircle,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
} from "lucide-react";

interface VideoChapter {
  id: number;
  timeRange: string;
  durationSec: number;
  title: string;
  subtitle: string;
  caption: string;
}

const CHAPTERS: VideoChapter[] = [
  {
    id: 0,
    timeRange: "00:00",
    durationSec: 10,
    title: "1. Pick Niche & Offer",
    subtitle: "Tell Toolyconvert Leads what business you sell to",
    caption:
      "Select an industry like Restaurants or Dental Clinics and enter what you're pitching — Toolyconvert Leads tailors every message automatically.",
  },
  {
    id: 1,
    timeRange: "00:10",
    durationSec: 10,
    title: "2. Verify Target City",
    subtitle: "Lock onto any neighborhood or radius",
    caption:
      "Choose Country, City, and Area. Coordinates and international WhatsApp dialing prefixes verify in under a second.",
  },
  {
    id: 2,
    timeRange: "00:20",
    durationSec: 10,
    title: "3. Build Your Lead Sheet",
    subtitle: "Extract phones, emails & owner contacts",
    caption:
      "Toolyconvert Leads scans live business listings and company sites, organizing every phone, email, and Lead Score into a clean sheet.",
  },
  {
    id: 3,
    timeRange: "00:30",
    durationSec: 10,
    title: "4. Export & 1-Click Outreach",
    subtitle: "Download Excel or message on WhatsApp / Email",
    caption:
      "Download a formatted Excel (.xlsx) / CSV file, or click any business row to launch WhatsApp or Email pre-filled with your pitch.",
  },
];

export function HowItWorksVideoPlayer() {
  const [chapterIdx, setChapterIdx] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [progress, setProgress] = useState(0); // 0 to 100 within current chapter
  const [speed, setSpeed] = useState<1 | 1.5>(1);

  useEffect(() => {
    if (!playing) return;
    const stepMs = 80;
    const timer = setInterval(() => {
      setProgress((prev) => {
        const increment = (stepMs / 1000 / 5.5) * 100 * speed; // ~5.5s per chapter for snappy interactive feel
        if (prev + increment >= 100) {
          setChapterIdx((c) => (c + 1) % CHAPTERS.length);
          return 0;
        }
        return prev + increment;
      });
    }, stepMs);
    return () => clearInterval(timer);
  }, [playing, speed]);

  function selectChapter(idx: number) {
    setChapterIdx(idx);
    setProgress(0);
    setPlaying(true);
  }

  const totalProgress = ((chapterIdx + progress / 100) / CHAPTERS.length) * 100;
  const elapsedSec = Math.min(39, Math.floor((totalProgress / 100) * 40));
  const chapter = CHAPTERS[chapterIdx];

  return (
    <section id="how-it-works" className="mx-auto max-w-[1320px] px-4 py-20 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-emerald-800">
            Interactive Product Walkthrough
          </span>
          <h2 className="mt-3 text-[32px] font-extrabold leading-[1.08] tracking-[-0.03em] text-[#111216] sm:text-[44px]">
            See how your business turns cities into{" "}
            <span className="font-serif italic font-normal text-emerald-700">
              booked deals
            </span>{" "}
            in 40 seconds.
          </h2>
        </div>

        <Link
          href="/workspace"
          className="inline-flex items-center gap-2 rounded-xl bg-[#111216] px-4 py-2.5 text-[13px] font-semibold text-white hover:bg-[#262830]"
        >
          Try It Live Now <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {/* Interactive Video Player Shell */}
      <div className="paper-card mt-8 overflow-hidden rounded-3xl">
        {/* Chapter Selector Strip */}
        <div className="grid grid-cols-2 border-b border-[#E4E1D8] bg-[#FAF9F5] sm:grid-cols-4">
          {CHAPTERS.map((ch, idx) => {
            const active = chapterIdx === idx;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => selectChapter(idx)}
                className={`relative border-b-2 px-4 py-3.5 text-left transition-colors ${
                  active
                    ? "border-emerald-600 bg-white"
                    : "border-transparent hover:bg-white/60"
                }`}
              >
                <span className="block font-mono text-[10.5px] font-semibold text-emerald-700">
                  {ch.timeRange}
                </span>
                <span className="mt-0.5 block text-[13px] font-bold text-[#111216]">
                  {ch.title}
                </span>
              </button>
            );
          })}
        </div>

        {/* 16:9 Animated Video Viewport */}
        <div className="relative bg-gradient-to-br from-[#F4F3ED] via-[#FAF9F5] to-[#EDF5F1] p-3 sm:p-10">
          <div className="mx-auto max-w-4xl overflow-hidden rounded-2xl border border-[#DFDCD2] bg-white shadow-[0_24px_60px_-20px_rgba(17,18,22,0.16)]">
            {/* Simulated Browser Top Bar */}
            <div className="flex items-center justify-between gap-2 border-b border-[#ECE9E0] bg-[#FAF9F5] px-3.5 py-2.5 sm:px-4">
              <div className="flex shrink-0 items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#E57373]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#FBBF24]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#34D399]" />
              </div>
              <span className="hidden truncate font-mono text-[11px] text-[#7C8190] sm:inline">
                vantage / walkthrough / {chapter.title.toLowerCase()}
              </span>
              <span className="rounded bg-emerald-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-800">
                WALKTHROUGH
              </span>
            </div>

            {/* Animated Scene Body */}
            <div className="relative min-h-[260px] p-4 sm:min-h-[320px] sm:p-8">
              <AnimatePresence mode="wait">
                {chapterIdx === 0 ? (
                  <motion.div
                    key="v0"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.25 }}
                    className="space-y-5"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="font-mono text-[11px] font-semibold uppercase text-emerald-700">
                          Step 01 · Business Qualification
                        </span>
                        <h3 className="text-[20px] font-bold text-[#111216]">
                          Choose who you want to sell to
                        </h3>
                      </div>
                      <span className="rounded-full bg-[#F3F1EA] px-3 py-1 font-mono text-[11px] text-[#4B4F5C]">
                        10+ Verticals
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                      {[
                        { label: "Restaurants & Dining", active: true },
                        { label: "Dental Clinics", active: false },
                        { label: "Salons & Spas", active: false },
                        { label: "Boutique Hotels", active: false },
                        { label: "Real Estate", active: false },
                        { label: "Custom Keyword", active: false },
                      ].map((item) => (
                        <div
                          key={item.label}
                          className={`rounded-xl border p-3 text-[13px] font-semibold ${
                            item.active
                              ? "border-emerald-600 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-500/20"
                              : "border-[#E4E1D8] bg-[#FAF9F5] text-[#4B4F5C]"
                          }`}
                        >
                          {item.label}
                        </div>
                      ))}
                    </div>

                    <div className="rounded-xl border border-[#E4E1D8] bg-[#FAF9F5] p-3.5">
                      <span className="block font-mono text-[10px] uppercase text-[#7C8190]">
                        Your Service / Pitch
                      </span>
                      <motion.p
                        initial={{ opacity: 0.4 }}
                        animate={{ opacity: 1 }}
                        transition={{ duration: 0.8 }}
                        className="mt-1 text-[13.5px] font-medium text-[#111216]"
                      >
                        &ldquo;Direct table reservation &amp; zero-commission online ordering&rdquo;
                      </motion.p>
                    </div>
                  </motion.div>
                ) : chapterIdx === 1 ? (
                  <motion.div
                    key="v1"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.25 }}
                    className="grid grid-cols-1 items-center gap-6 sm:grid-cols-12"
                  >
                    <div className="space-y-3 sm:col-span-6">
                      <span className="font-mono text-[11px] font-semibold uppercase text-blue-700">
                        Step 02 · Territory Verification
                      </span>
                      <h3 className="text-[20px] font-bold text-[#111216]">
                        Pinpoint Country, City &amp; Neighborhood
                      </h3>
                      <div className="space-y-2 text-[13px]">
                        <div className="rounded-lg border border-[#E4E1D8] bg-[#FAF9F5] px-3 py-2">
                          <span className="text-[#7C8190]">Country:</span>{" "}
                          <strong className="text-[#111216]">United States (+1)</strong>
                        </div>
                        <div className="rounded-lg border border-[#E4E1D8] bg-[#FAF9F5] px-3 py-2">
                          <span className="text-[#7C8190]">City &amp; Area:</span>{" "}
                          <strong className="text-[#111216]">South Congress, Austin</strong>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col items-center justify-center rounded-2xl border border-emerald-200 bg-emerald-50/70 p-6 sm:col-span-6">
                      <div className="relative flex h-28 w-28 items-center justify-center rounded-full border-2 border-emerald-500/40 bg-white">
                        <div className="absolute h-20 w-20 animate-ping rounded-full bg-emerald-400/20" />
                        <MapPin className="h-7 w-7 text-emerald-600" />
                      </div>
                      <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-1 font-mono text-[11px] font-semibold text-white">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Location Verified · 5 km Radius
                      </span>
                    </div>
                  </motion.div>
                ) : chapterIdx === 2 ? (
                  <motion.div
                    key="v2"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.25 }}
                    className="space-y-4"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="font-mono text-[11px] font-semibold uppercase text-emerald-700">
                          Step 03 · Ready Lead Sheet
                        </span>
                        <h3 className="text-[20px] font-bold text-[#111216]">
                          Contacts &amp; Approach Signals Extracted Live
                        </h3>
                      </div>
                      <span className="rounded-full bg-emerald-100 px-3 py-1 font-mono text-[11px] font-bold text-emerald-800">
                        100% READY
                      </span>
                    </div>

                    <div className="overflow-x-auto rounded-xl border border-[#E4E1D8]">
                      <div className="min-w-[460px]">
                        <div className="grid grid-cols-4 bg-[#FAF9F5] px-4 py-2 font-mono text-[10.5px] font-semibold uppercase text-[#7C8190]">
                          <span>Business</span>
                          <span>WhatsApp</span>
                          <span>Email</span>
                          <span className="text-right">Score</span>
                        </div>
                        {[
                          ["Bouldin Creek Cafe", "+1 512 416 1601", "info@bouldincreek.com", "86"],
                          ["Hoboken Pie", "+1 512 477 4256", "yo@hobokenpie.com", "86"],
                          ["Las Palomas Dining", "+1 512 327 9889", "info@laspalomas...", "86"],
                        ].map((row, idx) => (
                          <motion.div
                            key={row[0]}
                            initial={{ opacity: 0, x: -8 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: idx * 0.14 }}
                            className="grid grid-cols-4 items-center border-t border-[#ECE9E0] px-4 py-2.5 text-[12.5px]"
                          >
                            <span className="font-semibold text-[#111216]">{row[0]}</span>
                            <span className="font-mono text-[11.5px] text-emerald-700">{row[1]}</span>
                            <span className="truncate font-mono text-[11.5px] text-blue-700">{row[2]}</span>
                            <span className="text-right font-mono font-bold text-emerald-700">{row[3]}</span>
                          </motion.div>
                        ))}
                      </div>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key="v3"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.25 }}
                    className="grid grid-cols-1 gap-5 sm:grid-cols-12"
                  >
                    <div className="space-y-3 sm:col-span-5">
                      <span className="font-mono text-[11px] font-semibold uppercase text-emerald-700">
                        Step 04 · Export or Reach Out
                      </span>
                      <h3 className="text-[20px] font-bold text-[#111216]">
                        Download Excel or send via WhatsApp &amp; Email
                      </h3>
                      <div className="flex flex-wrap gap-2 pt-1">
                        <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E1D8] bg-[#FAF9F5] px-3 py-1.5 text-[12px] font-semibold text-[#111216]">
                          <Download className="h-3.5 w-3.5" /> CSV
                        </span>
                        <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#111216] px-3 py-1.5 text-[12px] font-semibold text-white">
                          <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-400" /> Excel (.xlsx)
                        </span>
                      </div>
                    </div>

                    <div className="rounded-xl border border-emerald-200 bg-[#FAF9F5] p-4 sm:col-span-7">
                      <div className="flex items-center justify-between border-b border-[#E4E1D8] pb-2.5">
                        <span className="text-[13px] font-bold text-[#111216]">
                          Bouldin Creek Cafe
                        </span>
                        <div className="flex gap-1.5">
                          <span className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2 py-0.5 text-[11px] font-semibold text-white">
                            <MessageCircle className="h-3 w-3" /> WhatsApp
                          </span>
                          <span className="inline-flex items-center gap-1 rounded bg-white px-2 py-0.5 text-[11px] font-semibold text-[#4B4F5C] border border-[#E4E1D8]">
                            <Mail className="h-3 w-3" /> Email
                          </span>
                        </div>
                      </div>
                      <p className="mt-3 text-[12.5px] leading-relaxed text-[#4B4F5C]">
                        &ldquo;Hi Bouldin Creek Cafe team, I noticed your South Congress spot isn&apos;t offering direct commission-free table booking yet. Want a 60-sec look at how Austin venues capture those orders directly?&rdquo;
                      </p>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Live Subtitle Caption Overlay */}
              <div className="mt-6 rounded-xl border border-[#ECE9E0] bg-[#FAF9F5] px-4 py-2.5 text-[12.5px] text-[#4B4F5C]">
                <strong className="mr-2 font-mono text-[11px] uppercase text-emerald-700">
                  Narration:
                </strong>
                {chapter.caption}
              </div>
            </div>

            {/* Video Playback Bar */}
            <div className="border-t border-[#E4E1D8] bg-[#111216] px-4 py-3 text-white">
              {/* Scrubber bar */}
              <div className="mb-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full rounded-full bg-emerald-400 transition-all duration-75"
                  style={{ width: `${totalProgress}%` }}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setPlaying((p) => !p)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500 text-[#05120B] hover:bg-emerald-400"
                    aria-label={playing ? "Pause walkthrough" : "Play walkthrough"}
                  >
                    {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => selectChapter(0)}
                    className="rounded-lg border border-white/15 p-1.5 text-white/80 hover:text-white"
                    aria-label="Restart walkthrough"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                  <span className="font-mono text-[11.5px] text-white/80">
                    00:{String(elapsedSec).padStart(2, "0")} / 00:40
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <span className="hidden items-center gap-1 font-mono text-[11px] text-emerald-300 sm:inline-flex">
                    <Volume2 className="h-3.5 w-3.5" />
                    Interactive Captions On
                  </span>
                  <button
                    type="button"
                    onClick={() => setSpeed((s) => (s === 1 ? 1.5 : 1))}
                    className="rounded border border-white/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-white hover:border-white/40"
                  >
                    {speed}x
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Business Use-Case Strip underneath the video */}
      <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
        {[
          {
            title: "For Agencies & Consultants",
            desc: "Find local businesses missing a website or online booking flow, export a clean Excel sheet, and pitch them with tailored observations.",
          },
          {
            title: "For B2B SaaS & Suppliers",
            desc: "Build city-by-city prospect lists for restaurants, clinics, gyms, or hotels with public phone numbers and emails.",
          },
          {
            title: "For WhatsApp & Email Teams",
            desc: "Stop copying numbers manually — launch pre-filled WhatsApp chats and personalized emails directly from your dashboard.",
          },
        ].map((box) => (
          <div
            key={box.title}
            className="rounded-2xl border border-[#E4E1D8] bg-white p-5"
          >
            <div className="flex items-center gap-2 text-[14px] font-bold text-[#111216]">
              <Sparkles className="h-4 w-4 text-emerald-600" />
              {box.title}
            </div>
            <p className="mt-1.5 text-[13px] leading-relaxed text-[#4B4F5C]">
              {box.desc}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

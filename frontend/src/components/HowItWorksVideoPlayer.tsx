"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Mail,
  MapPin,
  MessageCircle,
  Pause,
  Play,
  RotateCcw,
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
    title: "1. Choose who",
    subtitle: "Tell Toolyconvert Leads what business you sell to",
    caption:
      "Pick a business type and say what you offer. The messages are written around it.",
  },
  {
    id: 1,
    timeRange: "00:10",
    durationSec: 10,
    title: "2. Choose where",
    subtitle: "Lock onto any neighborhood or radius",
    caption:
      "Type a city and choose a country. We check the place before the search starts.",
  },
  {
    id: 2,
    timeRange: "00:20",
    durationSec: 10,
    title: "3. Get the list",
    subtitle: "Extract phones, emails & owner contacts",
    caption:
      "We read the public map and business websites, and put phones and emails in one list.",
  },
  {
    id: 3,
    timeRange: "00:30",
    durationSec: 10,
    title: "4. Download or write",
    subtitle: "Download Excel or message on WhatsApp / Email",
    caption:
      "Download the list, or open a business to send the message from your own WhatsApp or email.",
  },
];

export function HowItWorksVideoPlayer() {
  const [chapterIdx, setChapterIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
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
  }

  const totalProgress = ((chapterIdx + progress / 100) / CHAPTERS.length) * 100;
  const elapsedSec = Math.min(39, Math.floor((totalProgress / 100) * 40));
  const chapter = CHAPTERS[chapterIdx];

  return (
    <section id="how-it-works" className="mx-auto max-w-[1320px] px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h2 className="text-[26px] font-extrabold leading-tight tracking-[-0.03em] text-[#111216] sm:text-[40px]">
            See each step
          </h2>
        </div>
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
                <span className="block text-[12px] font-semibold text-emerald-700">
                  {idx === chapterIdx ? "Showing now" : "Show this step"}
                </span>
                <span className="mt-0.5 block text-[14px] font-bold text-[#111216]">
                  {ch.title}
                </span>
              </button>
            );
          })}
        </div>

        {/* 16:9 Animated Video Viewport */}
        <div className="relative bg-[#F4F3ED] p-3 sm:p-10">
          <div className="mx-auto max-w-4xl overflow-hidden rounded-2xl border border-[#DFDCD2] bg-white shadow-[0_24px_60px_-20px_rgba(17,18,22,0.16)]">
            {/* Simulated Browser Top Bar */}
            <div className="flex items-center justify-between gap-2 border-b border-[#ECE9E0] bg-[#FAF9F5] px-3.5 py-2.5 sm:px-4">
              <div className="flex shrink-0 items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#E57373]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#FBBF24]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#34D399]" />
              </div>
              <span className="text-[12px] font-medium text-[#5F6472]">Example</span>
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
                        <h3 className="text-[20px] font-bold text-[#111216]">
                          Choose who you want to sell to
                        </h3>
                      </div>
                      <span className="rounded-full bg-[#F3F1EA] px-3 py-1 text-[12px] text-[#4B4F5C]">
                        12 types, or your own
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                      {[
                        { label: "Restaurants", active: true },
                        { label: "Dental Clinics", active: false },
                        { label: "Salons & Spas", active: false },
                        { label: "Hotels", active: false },
                        { label: "Real Estate", active: false },
                        { label: "Your own type", active: false },
                      ].map((item) => (
                        <div
                          key={item.label}
                          className={`rounded-xl border p-3 text-[14px] font-semibold ${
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
                      <span className="block text-[12px] text-[#5F6472]">
                        What you offer
                      </span>
                      <motion.p
                        initial={{ opacity: 0.4 }}
                        animate={{ opacity: 1 }}
                        transition={{ duration: 0.8 }}
                        className="mt-1 text-[14px] font-medium text-[#111216]"
                      >
                        &ldquo;Online table booking for restaurants&rdquo;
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
                      <h3 className="text-[20px] font-bold text-[#111216]">
                        Choose the city and area
                      </h3>
                      <div className="space-y-2 text-[14px]">
                        <div className="rounded-lg border border-[#E4E1D8] bg-[#FAF9F5] px-3 py-2">
                          <span className="text-[#5F6472]">Country:</span>{" "}
                          <strong className="text-[#111216]">United States (+1)</strong>
                        </div>
                        <div className="rounded-lg border border-[#E4E1D8] bg-[#FAF9F5] px-3 py-2">
                          <span className="text-[#5F6472]">City &amp; Area:</span>{" "}
                          <strong className="text-[#111216]">South Congress, Austin</strong>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col items-center justify-center rounded-2xl border border-emerald-200 bg-emerald-50/70 p-6 sm:col-span-6">
                      <div className="relative flex h-28 w-28 items-center justify-center rounded-full border-2 border-emerald-500/40 bg-white">
                        
                        <MapPin className="h-7 w-7 text-emerald-600" />
                      </div>
                      <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-emerald-700 px-3 py-1 text-[12px] font-semibold text-white">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Place found, 5 km around it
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
                        <h3 className="text-[20px] font-bold text-[#111216]">
                          Your list is ready
                        </h3>
                      </div>
                      <span className="rounded-full bg-emerald-100 px-3 py-1 text-[12px] font-bold text-emerald-800">
                        3 businesses
                      </span>
                    </div>

                    <div className="overflow-x-auto rounded-xl border border-[#E4E1D8]">
                      <div className="min-w-[460px]">
                        <div className="grid grid-cols-4 bg-[#FAF9F5] px-4 py-2 text-[12px] font-semibold text-[#5F6472]">
                          <span>Business</span>
                          <span>WhatsApp</span>
                          <span>Email</span>
                          <span className="text-right">Score</span>
                        </div>
                        {[
                          ["Juniper Table", "+1 512-555-0101", "hello@juniper-table.example.com", "86"],
                          ["Copper Kettle Kitchen", "+1 512-555-0102", "info@copperkettle.example.com", "81"],
                          ["Harbor Street Pizza", "+1 512-555-0108", "Not listed", "64"],
                        ].map((row, idx) => (
                          <motion.div
                            key={row[0]}
                            initial={{ opacity: 0, x: -8 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: idx * 0.14 }}
                            className="grid grid-cols-4 items-center border-t border-[#ECE9E0] px-4 py-2.5 text-[13px]"
                          >
                            <span className="font-semibold text-[#111216]">{row[0]}</span>
                            <span className="text-[12px] text-emerald-700">{row[1]}</span>
                            <span className="truncate text-[12px] text-blue-700">{row[2]}</span>
                            <span className="text-right font-bold text-emerald-700">{row[3]}</span>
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
                      <h3 className="text-[20px] font-bold text-[#111216]">
                        Download it, or send a message
                      </h3>
                      <div className="flex flex-wrap gap-2 pt-1">
                        <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E1D8] bg-[#FAF9F5] px-3 py-1.5 text-[13px] font-semibold text-[#111216]">
                          <Download className="h-3.5 w-3.5" /> CSV
                        </span>
                        <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#111216] px-3 py-1.5 text-[13px] font-semibold text-white">
                          <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-400" /> Excel (.xlsx)
                        </span>
                      </div>
                    </div>

                    <div className="rounded-xl border border-emerald-200 bg-[#FAF9F5] p-4 sm:col-span-7">
                      <div className="flex items-center justify-between border-b border-[#E4E1D8] pb-2.5">
                        <span className="text-[14px] font-bold text-[#111216]">
                          Juniper Table
                        </span>
                        <div className="flex gap-1.5">
                          <span className="inline-flex items-center gap-1 rounded bg-emerald-700 px-2 py-0.5 text-[12px] font-semibold text-white">
                            <MessageCircle className="h-3 w-3" /> WhatsApp
                          </span>
                          <span className="inline-flex items-center gap-1 rounded bg-white px-2 py-0.5 text-[12px] font-semibold text-[#4B4F5C] border border-[#E4E1D8]">
                            <Mail className="h-3 w-3" /> Email
                          </span>
                        </div>
                      </div>
                      <p className="mt-3 text-[13px] leading-relaxed text-[#4B4F5C]">
                        &ldquo;Hi Juniper Table team, I could not find online booking on your website. I set this up for restaurants. Would a short look be useful?&rdquo;
                      </p>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Live Subtitle Caption Overlay */}
              <div className="mt-6 rounded-xl border border-[#ECE9E0] bg-[#FAF9F5] px-4 py-2.5 text-[13px] text-[#4B4F5C]">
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
                    className="flex h-11 w-11 items-center justify-center rounded-lg bg-emerald-500 text-[#05120B] hover:bg-emerald-400"
                    aria-label={playing ? "Pause walkthrough" : "Play walkthrough"}
                  >
                    {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => selectChapter(0)}
                    className="flex h-11 w-11 items-center justify-center rounded-lg border border-white/15 text-white/80 hover:text-white"
                    aria-label="Restart walkthrough"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                  <span className="text-[12px] text-white/80">
                    00:{String(elapsedSec).padStart(2, "0")} / 00:40
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setSpeed((s) => (s === 1 ? 1.5 : 1))}
                    className="min-h-11 min-w-11 rounded-lg border border-white/15 px-2 text-[13px] font-semibold text-white hover:border-white/40"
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
            title: "Agencies and freelancers",
            desc: "Find businesses with no website or online booking, and offer to build it.",
          },
          {
            title: "Software and suppliers",
            desc: "Build a list for each city you sell in, with phone numbers and emails.",
          },
          {
            title: "Sales teams",
            desc: "Open WhatsApp or email with the message ready, and mark who you contacted.",
          },
        ].map((box) => (
          <div
            key={box.title}
            className="rounded-2xl border border-[#E4E1D8] bg-white p-5"
          >
            <div className="flex items-center gap-2 text-[14px] font-bold text-[#111216]">
              {box.title}
            </div>
            <p className="mt-1.5 text-[14px] leading-relaxed text-[#4B4F5C]">
              {box.desc}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

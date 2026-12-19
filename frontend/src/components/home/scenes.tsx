"use client";

import { motion } from "framer-motion";
import { BellRing, Check, CheckCheck, FileText, MapPin, MessageCircle, Phone, TriangleAlert } from "lucide-react";

/** Drawn scenes that follow one made-up restaurant. Decorative: the step beside each one says the same in words. */

function Pop({ children, delay = 0, className = "" }: { children: React.ReactNode; delay?: number; className?: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14, scale: 0.97 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ delay, duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function ScoreRing({ score, size = 56 }: { score: number; size?: number }) {
  const r = 24;
  const length = 2 * Math.PI * r;
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg viewBox="0 0 56 56" className="absolute inset-0 h-full w-full -rotate-90">
        <circle cx="28" cy="28" r={r} fill="none" strokeWidth="5" stroke="#D9D4C5" />
        <motion.circle
          key={score}
          cx="28"
          cy="28"
          r={r}
          fill="none"
          strokeWidth="5"
          strokeLinecap="round"
          stroke="#047857"
          strokeDasharray={length}
          initial={{ strokeDashoffset: length }}
          whileInView={{ strokeDashoffset: length * (1 - score / 100) }}
          viewport={{ once: true }}
          transition={{ duration: 1, ease: "easeOut" }}
        />
      </svg>
      <span className="font-extrabold tabular-nums text-[#111216]" style={{ fontSize: size * 0.34, fontFamily: "var(--font-display)" }}>
        {score}
      </span>
    </span>
  );
}

const PLACES = [
  { name: "Copper Kettle Kitchen", note: "8 things to fix", score: 92, x: 46, y: 33 },
  { name: "Casa Violeta", note: "No website", score: 69, x: 76, y: 20 },
  { name: "Juniper Table", note: "No online booking", score: 69, x: 20, y: 18 },
];

export function FindScene() {
  return (
    <div className="relative h-full min-h-[430px] w-full overflow-hidden bg-[#E9E4D6]">
      <svg viewBox="0 0 700 560" preserveAspectRatio="xMidYMin slice" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <path d="M-20 330 C120 250 210 400 370 330 S600 210 740 300 V390 C600 300 520 400 380 420 S120 350 -20 430Z" fill="#B9D5D3" />
        <path d="M455 40h150v110H455z M60 60h110v80H60z" fill="#C5D8B4" />
        <g stroke="#fff" strokeWidth="13" fill="none" strokeLinecap="round">
          <path d="M-10 180H710M-10 20L710 70M210-10V300M430-10V320M640-10V280M-10 490H710M210 400V570M430 430V570M60-10L330 570" />
        </g>
        <g stroke="#F8F5EC" strokeWidth="6" fill="none">
          <path d="M-10 105H710M-10 250H710M105-10V290M320-10V310M535-10V270M105 440V570M320 440V570M560 400V570M-10 530H710" />
        </g>
        <path d="M-10 180H430V20" stroke="#F3C76B" strokeWidth="9" fill="none" />
      </svg>
      {[[10, 37], [31, 41], [62, 38], [88, 36], [60, 9], [35, 8]].map(([x, y]) => (
        <span key={`${x}-${y}`} className="absolute h-2.5 w-2.5 rounded-full border-2 border-white bg-[#8C8B80]" style={{ left: `${x}%`, top: `${y}%` }} />
      ))}
      {PLACES.map((p, i) => (
        <div key={p.name} className="absolute -translate-x-1/2 -translate-y-full" style={{ left: `${p.x}%`, top: `${p.y}%` }}>
          <Pop delay={0.15 + i * 0.12}>
            <span
              className={`relative flex items-center justify-center rounded-full border-[3px] border-white font-extrabold tabular-nums text-white shadow-lg after:absolute after:-bottom-2.5 after:h-3 after:w-3 after:rotate-45 after:border-b-[3px] after:border-r-[3px] after:border-white ${
                i === 0 ? "h-14 w-14 bg-emerald-700 text-[19px] after:bg-emerald-700" : "h-10 w-10 bg-[#111216] text-[14px] after:bg-[#111216]"
              }`}
            >
              {p.score}
            </span>
          </Pop>
        </div>
      ))}
      <Pop delay={0.45} className="absolute inset-x-3 bottom-3 rounded-2xl bg-white p-2 shadow-[0_24px_60px_-20px_rgba(6,40,30,.55)] sm:inset-x-6 sm:bottom-6">
        <p className="flex items-center gap-2 px-3 pb-2 pt-2 text-[13px] font-semibold text-[#4B4F5C]">
          <MapPin className="h-4 w-4 text-emerald-700" /> Restaurants in Austin
        </p>
        {PLACES.map((p, i) => (
          <div key={p.name} className={`flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 ${i === 0 ? "bg-emerald-50 ring-1 ring-emerald-600" : ""}`}>
            <span className="min-w-0">
              <span className="block truncate text-[14.5px] font-bold text-[#111216]">{p.name}</span>
              <span className="block truncate text-[13px] text-[#4B4F5C]">{p.note}</span>
            </span>
            <span className="flex items-center gap-2.5">
              <Phone className="h-4 w-4 text-emerald-700" />
              <MessageCircle className="h-4 w-4 text-emerald-700" />
              <span className="w-8 text-right text-[17px] font-extrabold tabular-nums text-[#111216]">{p.score}</span>
            </span>
          </div>
        ))}
      </Pop>
    </div>
  );
}

const FAULTS = [
  { n: 1, title: "No secure padlock", offer: "Set up https", x: 4, y: 6 },
  { n: 2, title: "No online booking", offer: "Add a booking form", x: 60, y: 68 },
  { n: 3, title: "Not set up for phones", offer: "Mobile redesign", x: 96, y: 34 },
  { n: 4, title: "Footer still says 2019", offer: "Content refresh", x: 74, y: 92 },
];

const Pin = ({ n }: { n: number }) => (
  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-white bg-rose-600 text-[13px] font-bold text-white shadow-md">{n}</span>
);

export function InspectScene() {
  return (
    <div className="flex h-full min-h-[430px] w-full flex-col gap-3 bg-[#E9E4D6] p-3 sm:p-6">
      <div className="relative min-h-[225px] flex-1">
        <div className="flex h-full flex-col overflow-hidden rounded-xl bg-white shadow-[0_24px_60px_-24px_rgba(6,40,30,.5)]">
          <div className="flex items-center gap-2 border-b border-[#E4E1D8] bg-[#F3F1EA] px-3 py-2 text-[12px] text-[#4B4F5C]">
            <TriangleAlert className="ml-6 h-3.5 w-3.5 shrink-0 text-rose-700" />
            <span className="font-semibold text-rose-700">Not secure</span>
            <span className="truncate">copper-kettle-kitchen.example.com</span>
          </div>
          <div className="flex items-center justify-between bg-[#5B2C1B] px-4 py-2.5 font-serif text-[#F8E9D2]">
            <span className="text-[17px]">Copper Kettle</span>
            <span className="text-[12px]">Home&nbsp;&nbsp; Menu&nbsp;&nbsp; Find us</span>
          </div>
          <div className="relative flex flex-1 flex-col justify-center overflow-hidden bg-[#D9A25F] px-5">
            <svg viewBox="0 0 400 200" preserveAspectRatio="xMaxYMax slice" className="absolute inset-0 h-full w-full" aria-hidden="true">
              <circle cx="315" cy="150" r="92" fill="#C2803E" />
              <circle cx="315" cy="150" r="70" fill="#F6E3C2" />
              <path d="M272 150a43 43 0 0 0 86 0z" fill="#8A4224" />
              <path d="M290 112c-9-13 9-19 0-33M315 108c-9-13 9-19 0-33M340 112c-9-13 9-19 0-33" stroke="#5B2C1B" strokeWidth="4" fill="none" strokeLinecap="round" />
            </svg>
            <p className="relative max-w-[60%] font-serif text-[23px] leading-none text-[#3E1C10] sm:text-[34px]">Southern cooking since 1998</p>
            <p className="relative mt-2 max-w-[55%] text-[12px] text-[#3E1C10]">To book a table please telephone us.</p>
          </div>
          <p className="bg-[#5B2C1B] px-4 py-2 text-center text-[12px] text-[#F8E9D2]">Copyright 2019</p>
        </div>
        {FAULTS.map((f, i) => (
          <div key={f.n} className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${f.x}%`, top: `${f.y}%` }}>
            <Pop delay={0.25 + i * 0.18}>
              <Pin n={f.n} />
            </Pop>
          </div>
        ))}
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {FAULTS.map((f, i) => (
          <Pop key={f.n} delay={0.35 + i * 0.18} className="flex items-center gap-2.5 rounded-xl bg-white px-3 py-2">
            <Pin n={f.n} />
            <span className="min-w-0 text-[13.5px] leading-snug">
              <span className="block font-bold text-[#111216]">{f.title}</span>
              <span className="block text-emerald-800">{f.offer}</span>
            </span>
          </Pop>
        ))}
      </div>
    </div>
  );
}

export function WriteScene() {
  return (
    <div className="relative h-full min-h-[430px] w-full overflow-hidden bg-[#E9E4D6]">
      <Pop delay={0.35} className="absolute right-2 top-6 w-[74%] rotate-[3deg] rounded-md bg-white p-5 shadow-[0_30px_60px_-24px_rgba(6,40,30,.5)] sm:right-5 sm:top-9 sm:w-[54%] sm:p-7">
        <p className="text-[12px] text-[#4B4F5C]">Proposal for</p>
        <p className="border-b-2 border-[#111216] pb-2 text-[17px] font-extrabold leading-tight text-[#111216] sm:text-[21px]">Copper Kettle Kitchen</p>
        {[["Online table booking", "$450"], ["Secure padlock (https)", "$60"], ["Mobile redesign", "$600"]].map(([a, b]) => (
          <p key={a} className="flex justify-between gap-2 border-b border-[#E4E1D8] py-2.5 text-[13px] text-[#272A34] sm:text-[14px]">
            {a} <b className="tabular-nums">{b}</b>
          </p>
        ))}
        <p className="flex justify-between pt-3 text-[15px] font-extrabold text-[#111216]">
          Total <span className="tabular-nums">$1,110</span>
        </p>
        <p className="mt-6 flex items-center gap-2 text-[12px] text-[#4B4F5C] max-sm:hidden">
          <FileText className="h-4 w-4" /> Your logo, your prices, saved as PDF
        </p>
      </Pop>
      <Pop delay={0.1} className="absolute bottom-4 left-3 right-8 overflow-hidden rounded-2xl bg-[#EFE7DB] shadow-[0_30px_70px_-24px_rgba(6,40,30,.65)] sm:bottom-8 sm:left-7 sm:right-auto sm:w-[58%]">
        <div className="flex items-center gap-3 bg-[#075E54] px-4 py-3 text-white">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#D9A25F] font-bold text-[#3E1C10]">C</span>
          <span className="text-[14px] font-semibold leading-tight">
            Copper Kettle Kitchen
            <span className="block text-[12px] font-normal text-white/85">+1 512-555-0102</span>
          </span>
        </div>
        <div className="p-3 sm:p-4">
          <p className="ml-auto max-w-[94%] rounded-xl rounded-tr-none bg-[#D9FDD3] px-3 py-2.5 text-[13.5px] leading-relaxed text-[#111216] sm:text-[14.5px]">
            Hi Copper Kettle Kitchen team, Alex Morgan from Northline Digital here. I noticed your website opens without the secure padlock. Can I
            send you a short note about it?
            <span className="mt-1 flex items-center justify-end gap-1 text-[12px] text-[#4B5F52]">
              10:24 <CheckCheck className="h-4 w-4 text-sky-700" />
            </span>
          </p>
        </div>
      </Pop>
    </div>
  );
}

const JOURNEY = [
  { day: "Day 1", title: "Message opened in WhatsApp", icon: MessageCircle, tone: "bg-amber-100 text-amber-900" },
  { day: "Day 4", title: "Reminder: follow up today", icon: BellRing, tone: "bg-rose-100 text-rose-800" },
  { day: "Day 5", title: "They replied", icon: CheckCheck, tone: "bg-sky-100 text-sky-900" },
  { day: "Day 7", title: "Proposal sent, $1,110", icon: FileText, tone: "bg-violet-100 text-violet-900" },
];

export function FollowScene() {
  return (
    <div className="flex h-full min-h-[430px] w-full flex-col justify-center bg-[#E9E4D6] p-3 sm:p-8">
      <div className="rounded-2xl bg-white p-4 shadow-[0_30px_70px_-30px_rgba(6,40,30,.6)] sm:p-7">
        <div className="flex items-center justify-between gap-3 border-b border-[#E4E1D8] pb-4">
          <span>
            <span className="block text-[17px] font-extrabold text-[#111216] sm:text-[21px]">Copper Kettle Kitchen</span>
            <span className="text-[13.5px] text-[#4B4F5C]">Note: call after 3 pm, ask for the manager</span>
          </span>
          <ScoreRing score={92} />
        </div>
        <ol className="relative mt-5 space-y-3.5 before:absolute before:bottom-5 before:left-[19px] before:top-5 before:w-0.5 before:bg-[#E4E1D8]">
          {JOURNEY.map((j, i) => (
            <li key={j.day}>
              <Pop delay={0.1 + i * 0.16} className="relative flex items-center gap-3.5">
                <span className={`flex h-10 w-10 items-center justify-center rounded-full ring-4 ring-white ${j.tone}`}>
                  <j.icon className="h-[18px] w-[18px]" />
                </span>
                <span className="flex-1 text-[14.5px] font-semibold text-[#111216] sm:text-[16px]">{j.title}</span>
                <span className="text-[13px] tabular-nums text-[#4B4F5C]">{j.day}</span>
              </Pop>
            </li>
          ))}
        </ol>
        <Pop delay={0.85} className="mt-5 flex items-center gap-3 rounded-xl bg-emerald-700 px-4 py-3.5 text-white">
          <Check className="h-5 w-5" strokeWidth={3} />
          <span className="text-[16px] font-extrabold sm:text-[19px]">Won on day 9</span>
        </Pop>
      </div>
    </div>
  );
}


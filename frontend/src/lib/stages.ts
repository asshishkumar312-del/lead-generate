import type { LeadStatus } from "./types";

/** One name per stage, everywhere it is shown. */
export const STAGES: { value: LeadStatus; label: string; dot: string; chip: string }[] = [
  { value: "new", label: "New", dot: "bg-slate-400", chip: "bg-[#F3F1EA] text-[#111216] border border-[#E4E1D8]" },
  { value: "qualified", label: "Qualified", dot: "bg-blue-600", chip: "bg-blue-50 text-blue-800 border border-blue-200" },
  { value: "contacted", label: "Contacted", dot: "bg-amber-500", chip: "bg-amber-50 text-amber-800 border border-amber-200" },
  { value: "replied", label: "Replied", dot: "bg-emerald-500", chip: "bg-emerald-50 text-emerald-800 border border-emerald-200" },
  { value: "proposal", label: "Proposal sent", dot: "bg-violet-600", chip: "bg-violet-50 text-violet-800 border border-violet-200" },
  { value: "won", label: "Won", dot: "bg-emerald-800", chip: "bg-emerald-700 text-white border border-emerald-700" },
  { value: "archived", label: "Not interested", dot: "bg-gray-400", chip: "bg-gray-100 text-gray-600 border border-gray-200" },
];

export const stageOf = (status: LeadStatus) => STAGES.find((s) => s.value === status) ?? STAGES[0];

/** Scores: 60 and up means easy to reach with something to fix. */
export const GOOD_SCORE = 60;
export const FAIR_SCORE = 40;
export const scoreChip = (score: number) =>
  score >= GOOD_SCORE
    ? "bg-emerald-100 text-emerald-800"
    : score >= FAIR_SCORE
      ? "bg-amber-100 text-amber-800"
      : "bg-[#F3F1EA] text-[#4B4F5C]";

/** Today in the visitor's own time zone, as 2026-12-24. */
export function localDay(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function dayLabel(day: string): string {
  if (day === localDay()) return "Today";
  if (day === localDay(1)) return "Tomorrow";
  if (day === localDay(-1)) return "Yesterday";
  return new Date(`${day}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

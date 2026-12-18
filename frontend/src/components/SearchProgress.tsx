import { Check, Loader2 } from "lucide-react";
import type { CrawlRunSummary } from "@/lib/types";

const STAGES = [
  { from: 0, label: "Checking the city" },
  { from: 20, label: "Finding businesses" },
  { from: 48, label: "Looking for emails on their websites" },
  { from: 82, label: "Writing your messages" },
];

export function SearchProgress({
  run,
  title,
  saved,
}: {
  run: Partial<CrawlRunSummary> | null;
  title: string;
  saved: boolean;
}) {
  const pct = Math.max(6, run?.progress_pct ?? 6);
  const done = run?.status === "completed";
  const current = STAGES.filter((s) => pct >= s.from).length - 1;
  const lastLog = run?.logs?.[run.logs.length - 1]?.message;

  return (
    <section className="paper-card mx-auto max-w-[640px] rounded-2xl p-5 sm:p-8">
      <div className="flex items-start justify-between gap-4">
        <h1 className="text-[22px] font-extrabold tracking-[-0.02em] text-[#111216] sm:text-[26px]">{title}</h1>
        <span className="text-[22px] font-bold tabular-nums text-emerald-700 sm:text-[26px]">{pct}%</span>
      </div>
      <div
        className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-[#ECE9E0]"
        role="progressbar"
        aria-label="Search progress"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div className="h-full rounded-full bg-emerald-700 transition-all duration-500" style={{ width: `${pct}%` }} />
      </div>
      <ol className="mt-6 space-y-3.5">
        {STAGES.map((s, i) => {
          const finished = done || i < current;
          const active = !done && i === current;
          return (
            <li
              key={s.label}
              className={`flex items-center gap-3 text-[15px] ${
                finished ? "text-[#4B4F5C]" : active ? "font-semibold text-[#111216]" : "text-[#6A6F7E]"
              }`}
            >
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                  finished ? "bg-emerald-700 text-white" : active ? "text-emerald-600" : "border border-[#D5D1C5]"
                }`}
              >
                {finished ? <Check className="h-3.5 w-3.5" /> : active ? <Loader2 className="h-5 w-5 animate-spin" /> : null}
              </span>
              {s.label}
            </li>
          );
        })}
      </ol>
      {lastLog ? (
        <p aria-live="polite" className="mt-6 border-t border-[#ECE9E0] pt-4 text-[13.5px] leading-snug text-[#4B4F5C]">
          {lastLog}
        </p>
      ) : null}
      <p className="mt-3 text-[13.5px] text-[#4B4F5C]">
        Usually under a minute. Your list opens by itself when it is ready.
        {saved ? " You can leave this page: the list will be in Saved lists." : ""}
      </p>
    </section>
  );
}

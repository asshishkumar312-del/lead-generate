"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BellRing, CheckCircle2, Loader2 } from "lucide-react";
import { getAuthToken, WATCH_FREQUENCY_LABELS, watchApi } from "@/lib/api";
import type { CrawlRunSummary, LeadWatch, WatchFrequency } from "@/lib/types";

type View =
  | { kind: "hidden" }
  | { kind: "form" }
  | { kind: "watching"; watch: LeadWatch; justCreated: boolean }
  | { kind: "from_watch" };

function formatWhen(iso: string | null): string {
  if (!iso) return "";
  return new Date(iso).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
}

/**
 * Under a finished search: turn it into a Lead Watch, so new businesses that
 * match it are found automatically. Only shown to signed-in users.
 */
export function WatchSearchCard({ run }: { run: CrawlRunSummary }) {
  const [view, setView] = useState<View>({ kind: "hidden" });
  const [frequency, setFrequency] = useState<WatchFrequency>("weekly");
  const [cap, setCap] = useState(10);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!getAuthToken() || run.status !== "completed") return;
    let active = true;
    watchApi
      .list()
      .then(({ watches }) => {
        if (!active) return;
        if (run.watch_id) {
          setView({ kind: "from_watch" });
          return;
        }
        const existing = watches.find((w) => w.last_run_id === run.id);
        setView(existing ? { kind: "watching", watch: existing, justCreated: false } : { kind: "form" });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [run.id, run.status, run.watch_id]);

  async function create() {
    setBusy(true);
    setError("");
    try {
      const { watch } = await watchApi.create({ run_id: run.id, frequency, max_new_per_run: cap });
      setView({ kind: "watching", watch, justCreated: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the watch.");
    } finally {
      setBusy(false);
    }
  }

  if (view.kind === "hidden") return null;

  if (view.kind === "from_watch") {
    return (
      <div className="mx-auto max-w-[1320px] px-4 pt-6 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-[13px] text-emerald-900">
          <span className="flex items-center gap-2 font-semibold">
            <BellRing className="h-4 w-4" />
            Found by Lead Watch: only businesses you did not have before.
          </span>
          <Link href="/watches" className="font-bold underline underline-offset-2">
            Manage watches
          </Link>
        </div>
      </div>
    );
  }

  if (view.kind === "watching") {
    const w = view.watch;
    return (
      <div className="mx-auto max-w-[1320px] px-4 pt-6 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-[13px] text-emerald-900">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>
              <b>{view.justCreated ? "Watching this search." : "You are watching this search."}</b>{" "}
              {w.status === "active"
                ? `${WATCH_FREQUENCY_LABELS[w.frequency]}, up to ${w.max_new_per_run} new businesses. Next check ${formatWhen(w.next_run_at)}.`
                : w.paused_reason || "Paused."}
            </span>
          </span>
          <Link href="/watches" className="font-bold underline underline-offset-2">
            Manage watches
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1320px] px-4 pt-6 sm:px-6 lg:px-8">
      <div className="paper-card flex flex-col gap-4 rounded-2xl p-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="max-w-xl">
          <p className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-emerald-700">
            <BellRing className="h-3.5 w-3.5" />
            Lead Watch
          </p>
          <h2 className="mt-1 text-[17px] font-bold text-[#111216]">Get new businesses like these automatically</h2>
          <p className="mt-1 text-[13px] leading-relaxed text-[#4B4F5C]">
            We re-run this search on a schedule and keep only businesses you don&apos;t have yet. You pay 1 credit per
            new lead, never more than your limit per check. Nothing new means nothing charged.
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-[12px] font-semibold text-[#4B4F5C]">
            How often
            <select
              value={frequency}
              onChange={(e) => setFrequency(e.target.value as WatchFrequency)}
              className="mt-1 block rounded-xl border border-[#E4E1D8] bg-white px-3 py-2 text-[13px] text-[#111216]"
            >
              {(Object.keys(WATCH_FREQUENCY_LABELS) as WatchFrequency[]).map((f) => (
                <option key={f} value={f}>
                  {WATCH_FREQUENCY_LABELS[f]}
                </option>
              ))}
            </select>
          </label>
          <label className="text-[12px] font-semibold text-[#4B4F5C]">
            Max new leads per check
            <select
              value={cap}
              onChange={(e) => setCap(Number(e.target.value))}
              className="mt-1 block rounded-xl border border-[#E4E1D8] bg-white px-3 py-2 text-[13px] text-[#111216]"
            >
              {[5, 10, 20, 50].map((n) => (
                <option key={n} value={n}>
                  {n} (max {n} credits)
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={create}
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-[13px] font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <BellRing className="h-4 w-4" />}
            Watch this search
          </button>
        </div>
        {error ? <p className="text-[13px] font-semibold text-rose-700 lg:basis-full">{error}</p> : null}
      </div>
    </div>
  );
}

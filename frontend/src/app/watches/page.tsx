"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  BellRing,
  ChevronDown,
  ChevronUp,
  Loader2,
  MapPin,
  Pause,
  Play,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { TopBar } from "@/components/TopBar";
import { fetchCurrentUser, getAuthToken, WATCH_FREQUENCY_LABELS, watchApi } from "@/lib/api";
import type { CrawlRunSummary, LeadWatch, WatchFrequency } from "@/lib/types";

type PageState =
  | { kind: "loading" }
  | { kind: "guest" }
  | { kind: "error"; message: string }
  | { kind: "ready"; watches: LeadWatch[]; limit: number };

function when(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
}

export default function WatchesPage() {
  const [state, setState] = useState<PageState>({ kind: "loading" });

  const load = useCallback(async () => {
    if (!getAuthToken()) {
      setState({ kind: "guest" });
      return;
    }
    try {
      const data = await watchApi.list();
      setState({ kind: "ready", watches: data.watches, limit: data.limit });
    } catch (err) {
      setState({ kind: "error", message: err instanceof Error ? err.message : "Could not load your watches." });
    }
  }, []);

  useEffect(() => {
    // Runs after mount so the signed-in check reads localStorage on the client only.
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [load]);

  const replace = (w: LeadWatch) =>
    setState((s) => (s.kind === "ready" ? { ...s, watches: s.watches.map((x) => (x.id === w.id ? w : x)) } : s));
  const drop = (id: string) =>
    setState((s) => (s.kind === "ready" ? { ...s, watches: s.watches.filter((x) => x.id !== id) } : s));

  const activeCount = state.kind === "ready" ? state.watches.filter((w) => w.status === "active").length : 0;

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F5] light-grid">
      <TopBar activeTab="watches" />

      <main className="mx-auto w-full max-w-[1100px] flex-1 px-4 py-8 sm:px-6 lg:px-8">
        <div className="border-b border-[#E4E1D8] pb-5">
          <p className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-emerald-700">
            <BellRing className="h-3.5 w-3.5" />
            Lead Watch
          </p>
          <h1 className="mt-1 text-[28px] font-extrabold tracking-[-0.02em] text-[#111216]">
            New businesses, found for you
          </h1>
          <p className="mt-1.5 max-w-2xl text-[14px] leading-relaxed text-[#4B4F5C]">
            Each watch re-runs a search on a schedule and keeps only businesses you don&apos;t have yet, so every check
            brings fresh prospects. You pay 1 credit per new lead, up to the limit you set. A check that finds nothing
            new costs nothing.
          </p>
          {state.kind === "ready" ? (
            <p className="mt-3 font-mono text-[12px] text-[#7C8190]">
              {activeCount} of {state.limit} active watches used
            </p>
          ) : null}
        </div>

        {state.kind === "loading" ? (
          <div className="flex items-center justify-center py-20 text-[14px] text-[#4B4F5C]">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-emerald-600" />
            Loading your watches...
          </div>
        ) : state.kind === "guest" ? (
          <div className="paper-card mt-8 rounded-2xl p-10 text-center">
            <h2 className="text-[18px] font-bold text-[#111216]">Create a free account to use Lead Watch</h2>
            <p className="mx-auto mt-1.5 max-w-md text-[14px] text-[#4B4F5C]">
              Run a search, then press <b>Watch this search</b>. We check it again on your schedule and add only new
              businesses to your lists.
            </p>
            <div className="mt-5 flex justify-center gap-3">
              <Link
                href="/register?next=/watches"
                className="rounded-xl bg-emerald-600 px-4 py-2 text-[13px] font-bold text-white hover:bg-emerald-700"
              >
                Create free account
              </Link>
              <Link
                href="/login?next=/watches"
                className="rounded-xl border border-[#E4E1D8] bg-white px-4 py-2 text-[13px] font-bold text-[#111216]"
              >
                Log in
              </Link>
            </div>
          </div>
        ) : state.kind === "error" ? (
          <div className="paper-card mt-8 flex items-center gap-2 rounded-2xl p-6 text-[14px] text-rose-700">
            <AlertCircle className="h-5 w-5" />
            {state.message}
          </div>
        ) : state.watches.length === 0 ? (
          <div className="paper-card mt-8 rounded-2xl p-10 text-center">
            <h2 className="text-[18px] font-bold text-[#111216]">No watches yet</h2>
            <p className="mx-auto mt-1.5 max-w-md text-[14px] text-[#4B4F5C]">
              Open a finished search in <b>Saved Lists</b> and press <b>Watch this search</b>. New businesses that match
              it will show up here.
            </p>
            <div className="mt-5 flex justify-center gap-3">
              <Link
                href="/runs"
                className="rounded-xl bg-emerald-600 px-4 py-2 text-[13px] font-bold text-white hover:bg-emerald-700"
              >
                Open Saved Lists
              </Link>
              <Link
                href="/workspace"
                className="rounded-xl border border-[#E4E1D8] bg-white px-4 py-2 text-[13px] font-bold text-[#111216]"
              >
                New search
              </Link>
            </div>
          </div>
        ) : (
          <div className="mt-6 space-y-4">
            {state.watches.map((w) => (
              <WatchCard key={w.id} watch={w} onChange={replace} onDelete={drop} />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

function WatchCard({
  watch,
  onChange,
  onDelete,
}: {
  watch: LeadWatch;
  onChange: (w: LeadWatch) => void;
  onDelete: (id: string) => void;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [open, setOpen] = useState(false);
  const [runs, setRuns] = useState<CrawlRunSummary[] | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function act(name: string, fn: () => Promise<void>) {
    setBusy(name);
    setMessage(null);
    try {
      await fn();
    } catch (err) {
      setMessage({ tone: "error", text: err instanceof Error ? err.message : "Something went wrong." });
    } finally {
      setBusy("");
    }
  }

  const save = (payload: Parameters<typeof watchApi.update>[1]) =>
    act("save", async () => {
      const { watch: w } = await watchApi.update(watch.id, payload);
      onChange(w);
    });

  const checkNow = () =>
    act("check", async () => {
      const { run_id } = await watchApi.checkNow(watch.id);
      router.push(`/runs/${run_id}`);
    });

  const viewNew = () =>
    act("view", async () => {
      await watchApi.markSeen(watch.id);
      void fetchCurrentUser(); // refreshes the badge in the top bar
      router.push(watch.last_run_id ? `/runs/${watch.last_run_id}` : "/runs");
    });

  async function toggleHistory() {
    const next = !open;
    setOpen(next);
    if (next && runs === null) {
      try {
        setRuns((await watchApi.get(watch.id)).runs);
      } catch {
        setRuns([]);
      }
    }
  }

  const place = [watch.summary.area, watch.summary.city, watch.summary.country].filter(Boolean).join(", ");
  const active = watch.status === "active";

  return (
    <div className="paper-card rounded-2xl p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[17px] font-bold text-[#111216]">{watch.name}</h2>
            <span
              className={`rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold ${
                active ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
              }`}
            >
              {active ? "Active" : "Paused"}
            </span>
            {watch.unseen_new > 0 ? (
              <span className="rounded-full bg-[#111216] px-2 py-0.5 font-mono text-[11px] font-semibold text-white">
                {watch.unseen_new} new
              </span>
            ) : null}
          </div>
          <p className="mt-1 flex items-center gap-1.5 text-[13px] text-[#4B4F5C]">
            <MapPin className="h-3.5 w-3.5" />
            {place} · within {watch.summary.radius_km} km
          </p>
          {!active && watch.paused_reason ? (
            <p className="mt-2 text-[13px] font-semibold text-amber-800">{watch.paused_reason}</p>
          ) : null}
        </div>

        <div className="flex flex-wrap gap-2">
          {watch.unseen_new > 0 ? (
            <button
              type="button"
              onClick={viewNew}
              disabled={!!busy}
              className="rounded-xl bg-emerald-600 px-3 py-2 text-[13px] font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              See {watch.unseen_new} new
            </button>
          ) : null}
          <button
            type="button"
            onClick={checkNow}
            disabled={!!busy || !active}
            title={active ? "Run a check now" : "Resume the watch first"}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E1D8] bg-white px-3 py-2 text-[13px] font-bold text-[#111216] disabled:opacity-50"
          >
            {busy === "check" ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            Check now
          </button>
          <button
            type="button"
            onClick={() => save({ status: active ? "paused" : "active" })}
            disabled={!!busy}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E1D8] bg-white px-3 py-2 text-[13px] font-bold text-[#111216] disabled:opacity-50"
          >
            {active ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {active ? "Pause" : "Resume"}
          </button>
        </div>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-3 text-[13px] lg:grid-cols-4">
        <div>
          <dt className="text-[#7C8190]">Next check</dt>
          <dd className="font-semibold text-[#111216]">{active ? when(watch.next_run_at) : "Paused"}</dd>
        </div>
        <div>
          <dt className="text-[#7C8190]">Last check</dt>
          <dd className="font-semibold text-[#111216]">
            {watch.runs_count > 0 ? `${watch.last_new_count} new · ${when(watch.last_run_at)}` : when(watch.last_run_at)}
          </dd>
        </div>
        <div>
          <dt className="text-[#7C8190]">New found so far</dt>
          <dd className="font-semibold text-[#111216]">
            {watch.total_new} in {watch.runs_count} {watch.runs_count === 1 ? "check" : "checks"}
          </dd>
        </div>
        <div className="flex gap-2">
          <label className="text-[#7C8190]">
            Schedule
            <select
              value={watch.frequency}
              onChange={(e) => save({ frequency: e.target.value as WatchFrequency })}
              disabled={!!busy}
              className="mt-0.5 block w-full rounded-lg border border-[#E4E1D8] bg-white px-2 py-1 text-[13px] font-semibold text-[#111216]"
            >
              {(Object.keys(WATCH_FREQUENCY_LABELS) as WatchFrequency[]).map((f) => (
                <option key={f} value={f}>
                  {WATCH_FREQUENCY_LABELS[f]}
                </option>
              ))}
            </select>
          </label>
          <label className="text-[#7C8190]">
            Max per check
            <select
              value={watch.max_new_per_run}
              onChange={(e) => save({ max_new_per_run: Number(e.target.value) })}
              disabled={!!busy}
              className="mt-0.5 block w-full rounded-lg border border-[#E4E1D8] bg-white px-2 py-1 text-[13px] font-semibold text-[#111216]"
            >
              {Array.from(new Set([5, 10, 20, 50, watch.max_new_per_run]))
                .sort((a, b) => a - b)
                .map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
            </select>
          </label>
        </div>
      </dl>

      {watch.empty_streak >= 3 ? (
        <p className="mt-3 rounded-xl bg-[#FAF9F5] px-3 py-2 text-[13px] text-[#4B4F5C]">
          The last {watch.empty_streak} checks found nothing new here. Try a wider radius or a nearby area in a new
          search, or check less often.
        </p>
      ) : null}

      {message ? (
        <p className={`mt-3 text-[13px] font-semibold ${message.tone === "error" ? "text-rose-700" : "text-emerald-700"}`}>
          {message.text}
        </p>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#ECE9E0] pt-3">
        <button
          type="button"
          onClick={toggleHistory}
          className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#4B4F5C] hover:text-[#111216]"
        >
          {open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          Past checks
        </button>
        {confirmDelete ? (
          <span className="flex items-center gap-2 text-[13px]">
            <span className="text-[#4B4F5C]">Delete this watch? Leads it found stay in Saved Lists.</span>
            <button
              type="button"
              onClick={() =>
                act("delete", async () => {
                  await watchApi.remove(watch.id);
                  onDelete(watch.id);
                })
              }
              className="font-bold text-rose-700"
            >
              Delete
            </button>
            <button type="button" onClick={() => setConfirmDelete(false)} className="font-semibold text-[#4B4F5C]">
              Cancel
            </button>
          </span>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#7C8190] hover:text-rose-700"
          >
            <Trash2 className="h-4 w-4" />
            Delete
          </button>
        )}
      </div>

      {open ? (
        <div className="mt-3">
          {runs === null ? (
            <p className="text-[13px] text-[#7C8190]">Loading...</p>
          ) : runs.length === 0 ? (
            <p className="text-[13px] text-[#7C8190]">No checks yet. The first one runs at the next check time.</p>
          ) : (
            <ul className="divide-y divide-[#ECE9E0] text-[13px]">
              {runs.map((r) => (
                <li key={r.id} className="flex items-center justify-between py-2">
                  <span className="text-[#4B4F5C]">{when(r.created_at)}</span>
                  <span className="font-semibold text-[#111216]">
                    {r.status === "completed"
                      ? `${r.lead_count} new`
                      : r.status === "failed"
                        ? "Failed (no charge)"
                        : "Running..."}
                  </span>
                  <Link href={`/runs/${r.id}`} className="font-bold text-emerald-700 hover:underline">
                    Open
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}

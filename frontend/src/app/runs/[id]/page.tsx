"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { AlertCircle, ArrowLeft, Loader2 } from "lucide-react";
import { LeadSheetWorkspace } from "@/components/LeadSheetWorkspace";
import { TopBar } from "@/components/TopBar";
import { WatchSearchCard } from "@/components/WatchSearchCard";
import { fetchRunDetail } from "@/lib/api";
import type { CrawlRunDetail } from "@/lib/types";

export default function RunDetailPage() {
  const params = useParams<{ id: string }>();
  const runId = params.id;

  const [run, setRun] = useState<CrawlRunDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | null = null;

    async function load() {
      try {
        const data = await fetchRunDetail(runId);
        if (!active) return;
        setRun(data);
        if (data.status === "queued" || data.status === "running") {
          timer = setTimeout(load, 1200);
        }
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to load campaign.");
      }
    }

    load();
    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
  }, [runId]);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F5] light-grid">
      <TopBar activeTab="runs" />

      <main className="flex-1">
        {error ? (
          <div className="mx-auto max-w-[720px] px-4 py-16">
            <div className="paper-card rounded-2xl p-6">
              <div className="flex items-center gap-2 font-semibold text-rose-700">
                <AlertCircle className="h-5 w-5" />
                Could not load campaign
              </div>
              <p className="mt-2 text-[14px] text-[#4B4F5C]">{error}</p>
              <Link
                href="/workspace"
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#111216] px-4 py-2 text-[13px] font-bold text-white"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to Lead Studio
              </Link>
            </div>
          </div>
        ) : !run ? (
          <div className="flex items-center justify-center py-24 text-[14px] text-[#4B4F5C]">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-emerald-600" />
            Loading lead sheet...
          </div>
        ) : run.status === "queued" || run.status === "running" ? (
          <div className="mx-auto max-w-[760px] px-4 py-12">
            <div className="paper-card rounded-2xl p-6">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-[15px] font-bold text-[#111216]">
                  <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />
                  {run.current_stage}
                </span>
                <span className="font-mono text-[13px] font-semibold text-emerald-700">
                  {run.progress_pct}%
                </span>
              </div>
              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#ECE9E0]">
                <div
                  className="h-full rounded-full bg-emerald-600 transition-all duration-300"
                  style={{ width: `${run.progress_pct}%` }}
                />
              </div>
              <div className="mt-4 rounded-xl border border-[#E4E1D8] bg-[#FAF9F5] p-4 font-mono text-[12px] text-[#111216]">
                {run.logs.map((l, idx) => (
                  <div key={idx} className="py-0.5">
                    <span className="mr-2 text-[#7C8190]">
                      {new Date(l.ts).toLocaleTimeString([], { hour12: false })}
                    </span>
                    {l.message}
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : run.status === "failed" ? (
          <div className="mx-auto max-w-[760px] px-4 py-12">
            <div className="paper-card rounded-2xl p-6">
              <h1 className="text-[18px] font-bold text-rose-700">
                Extraction could not complete
              </h1>
              <p className="mt-2 text-[14px] text-[#4B4F5C]">
                {run.error_message || "An upstream error interrupted the search."}
              </p>
              <Link
                href="/workspace"
                className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-[#111216] px-4 py-2 text-[13px] font-bold text-white"
              >
                <ArrowLeft className="h-4 w-4" />
                Adjust Search &amp; Retry
              </Link>
            </div>
          </div>
        ) : (
          <>
            <WatchSearchCard run={run} />
            <LeadSheetWorkspace initialRun={run} />
          </>
        )}
      </main>
    </div>
  );
}

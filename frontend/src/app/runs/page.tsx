"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Download,
  FileSpreadsheet,
  Loader2,
  Plus,
} from "lucide-react";
import { TopBar } from "@/components/TopBar";
import { fetchRuns, getExportUrl } from "@/lib/api";
import { runTitle } from "@/lib/searchOptions";
import type { CrawlRunSummary } from "@/lib/types";

export default function RunsPage() {
  const [runs, setRuns] = useState<CrawlRunSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchRuns()
      .then((data) => setRuns(data))
      .finally(() => setLoading(false));
  }, []);

  // Searches for several cities finish one after the other: keep the list current.
  const working = runs.some((r) => r.status === "queued" || r.status === "running");
  useEffect(() => {
    if (!working) return;
    const timer = setInterval(() => {
      fetchRuns().then(setRuns).catch(() => {});
    }, 4000);
    return () => clearInterval(timer);
  }, [working]);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F5]">
      <TopBar activeTab="runs" runCount={runs.length} />

      <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E4E1D8] pb-5">
          <div>
            <h1 className="mt-1 text-[28px] font-extrabold tracking-[-0.02em] text-[#111216]">
              Saved lists
            </h1>
          </div>
          <Link
            href="/workspace"
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-[14px] font-bold text-white hover:bg-emerald-800"
          >
            <Plus className="h-4 w-4" />
            New search
          </Link>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20 text-[14px] text-[#4B4F5C]">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-emerald-600" />
            Loading your lists...
          </div>
        ) : runs.length === 0 ? (
          <div className="paper-card mt-8 rounded-2xl p-12 text-center">
            <h2 className="text-[18px] font-bold text-[#111216]">
              No lead campaigns yet
            </h2>
            <p className="mt-1.5 text-[14px] text-[#4B4F5C]">
              Your searches are kept here, so you can open or download them again.
            </p>
            <Link
              href="/workspace"
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-[14px] font-bold text-white hover:bg-emerald-800"
            >
              Find leads
            </Link>
          </div>
        ) : (
          <div className="mt-6 space-y-3">
            {runs.map((run) => (
              <div
                key={run.id}
                className="paper-card flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5 transition-colors hover:border-[#111216]/30"
              >
                <div className="min-w-0 basis-full sm:basis-0 sm:min-w-[260px] flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded border border-[#E4E1D8] bg-[#FAF9F5] px-2 py-0.5 text-[12px] text-[#4B4F5C]">
                      {runTitle(run)}
                    </span>
                    <span
                      className={`rounded px-2 py-0.5 text-[12px] font-semibold ${
                        run.status === "completed"
                          ? "bg-emerald-100 text-emerald-800"
                          : run.status === "failed"
                          ? "bg-rose-100 text-rose-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {run.status === "completed" ? "Ready" : run.status === "failed" ? "Did not finish" : "Searching"}
                    </span>
                    <span className="text-[12px] text-[#5F6472]">
                      {new Date(run.created_at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}
                    </span>
                  </div>
                  <h2 className="mt-2 text-[17px] font-bold text-[#111216]">
                    {run.area ? `${run.area}, ` : ""}
                    {run.city}, {run.country}
                  </h2>
                  <p className="mt-0.5 text-[14px] text-[#4B4F5C]">
                    {run.lead_count} {run.lead_count === 1 ? "business" : "businesses"}. Offer: {run.pitch_goal}
                  </p>
                </div>

                <div className="flex w-full items-center gap-2.5 sm:w-auto [&>a]:min-h-11 [&>a]:flex-1 [&>a]:justify-center [&>a]:whitespace-nowrap">

                  {run.status === "completed" && run.lead_count > 0 ? (
                    <>
                      <a
                        href={getExportUrl(run.id, "csv")}
                        download
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E1D8] bg-[#FAF9F5] px-3 py-2 text-[13px] font-medium text-[#111216] hover:border-[#111216]"
                      >
                        <Download className="h-3.5 w-3.5" />
                        CSV
                      </a>
                      <a
                        href={getExportUrl(run.id, "xlsx")}
                        download
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E1D8] bg-[#FAF9F5] px-3 py-2 text-[13px] font-medium text-[#111216] hover:border-[#111216]"
                      >
                        <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
                        Excel
                      </a>
                    </>
                  ) : null}

                  <Link
                    href={`/runs/${run.id}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#111216] px-4 py-2 text-[14px] font-bold text-white hover:bg-[#272A34]"
                  >
                    Open list
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

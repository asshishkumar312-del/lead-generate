"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  Download,
  FileSpreadsheet,
  Loader2,
  Plus,
} from "lucide-react";
import { TopBar } from "@/components/TopBar";
import { fetchRuns, getExportUrl } from "@/lib/api";
import type { CrawlRunSummary } from "@/lib/types";

export default function RunsPage() {
  const [runs, setRuns] = useState<CrawlRunSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchRuns()
      .then((data) => setRuns(data))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F5] light-grid">
      <TopBar activeTab="runs" runCount={runs.length} />

      <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E4E1D8] pb-5">
          <div>
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-emerald-700">
              Campaign Archive
            </p>
            <h1 className="mt-1 text-[28px] font-extrabold tracking-[-0.02em] text-[#111216]">
              Saved Lead Sheets
            </h1>
          </div>
          <Link
            href="/workspace"
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-[13px] font-bold text-white hover:bg-emerald-700"
          >
            <Plus className="h-4 w-4" />
            New Lead Brief
          </Link>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20 text-[14px] text-[#4B4F5C]">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-emerald-600" />
            Loading saved campaigns...
          </div>
        ) : runs.length === 0 ? (
          <div className="paper-card mt-8 rounded-2xl p-12 text-center">
            <h2 className="text-[18px] font-bold text-[#111216]">
              No lead campaigns yet
            </h2>
            <p className="mt-1.5 text-[14px] text-[#4B4F5C]">
              Launch a guided brief in the Lead Studio to discover local businesses and export your first sheet.
            </p>
            <Link
              href="/workspace"
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-[13.5px] font-bold text-white hover:bg-emerald-700"
            >
              Create First Brief
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <div className="mt-6 space-y-3">
            {runs.map((run) => (
              <div
                key={run.id}
                className="paper-card flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5 transition-colors hover:border-[#111216]/30"
              >
                <div className="min-w-[260px] flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded border border-[#E4E1D8] bg-[#FAF9F5] px-2 py-0.5 font-mono text-[11px] uppercase text-[#4B4F5C]">
                      {run.category}
                    </span>
                    <span
                      className={`rounded px-2 py-0.5 font-mono text-[10.5px] font-semibold uppercase ${
                        run.status === "completed"
                          ? "bg-emerald-100 text-emerald-800"
                          : run.status === "failed"
                          ? "bg-rose-100 text-rose-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {run.status}
                    </span>
                    <span className="font-mono text-[11px] text-[#7C8190]">
                      #{run.id} · {new Date(run.created_at).toLocaleString()}
                    </span>
                  </div>
                  <h2 className="mt-2 text-[17px] font-bold text-[#111216]">
                    {run.area ? `${run.area}, ` : ""}
                    {run.city}, {run.country}
                  </h2>
                  <p className="mt-0.5 text-[13px] text-[#4B4F5C]">
                    Pitch: {run.pitch_goal}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="mr-2 text-right">
                    <span className="block font-mono text-[10px] uppercase text-[#7C8190]">
                      Extracted
                    </span>
                    <span className="font-mono text-[20px] font-bold text-emerald-700">
                      {run.lead_count}
                    </span>
                  </div>

                  {run.status === "completed" && run.lead_count > 0 ? (
                    <>
                      <a
                        href={getExportUrl(run.id, "csv")}
                        download
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E1D8] bg-[#FAF9F5] px-3 py-2 text-[12.5px] font-medium text-[#111216] hover:border-[#111216]"
                      >
                        <Download className="h-3.5 w-3.5" />
                        CSV
                      </a>
                      <a
                        href={getExportUrl(run.id, "xlsx")}
                        download
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E1D8] bg-[#FAF9F5] px-3 py-2 text-[12.5px] font-medium text-[#111216] hover:border-[#111216]"
                      >
                        <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
                        Excel
                      </a>
                    </>
                  ) : null}

                  <Link
                    href={`/runs/${run.id}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#111216] px-4 py-2 text-[13px] font-bold text-white hover:bg-[#272A34]"
                  >
                    Open Sheet
                    <ArrowRight className="h-4 w-4" />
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

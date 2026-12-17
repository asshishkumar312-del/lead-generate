"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { AlertCircle, ArrowLeft, Loader2 } from "lucide-react";
import { OutreachStudio } from "@/components/OutreachStudio";
import { TopBar } from "@/components/TopBar";
import { fetchLeadDetail } from "@/lib/api";
import type { LeadRecord } from "@/lib/types";

export default function LeadDetailPage() {
  const params = useParams<{ id: string }>();
  const leadId = params.id;

  const [lead, setLead] = useState<LeadRecord | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchLeadDetail(leadId)
      .then((data) => setLead(data))
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Failed to load lead.")
      );
  }, [leadId]);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F5] light-grid">
      <TopBar activeTab="detail" />

      <main className="mx-auto w-full max-w-[940px] flex-1 px-4 py-8 sm:px-6 lg:px-8">
        {error ? (
          <div className="paper-card rounded-2xl p-6">
            <div className="flex items-center gap-2 font-semibold text-rose-700">
              <AlertCircle className="h-5 w-5" />
              Lead not found
            </div>
            <p className="mt-2 text-[14px] text-[#4B4F5C]">{error}</p>
            <Link
              href="/runs"
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#111216] px-4 py-2 text-[13px] font-bold text-white"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Campaigns
            </Link>
          </div>
        ) : !lead ? (
          <div className="flex items-center justify-center py-24 text-[14px] text-[#4B4F5C]">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-emerald-600" />
            Loading lead profile...
          </div>
        ) : (
          <div>
            <div className="mb-5 flex items-center justify-between">
              <Link
                href={`/runs/${lead.run_id}`}
                className="inline-flex items-center gap-1.5 font-mono text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#4B4F5C] hover:text-[#111216]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Campaign Sheet
              </Link>
              {lead.run_context ? (
                <span className="font-mono text-[11.5px] text-[#7C8190]">
                  {lead.run_context.city}, {lead.run_context.country}
                </span>
              ) : null}
            </div>

            <div className="paper-card rounded-2xl p-6 sm:p-8">
              <OutreachStudio
                lead={lead}
                onLeadUpdated={(updated) => setLead(updated)}
                showFullPageLink={false}
              />
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

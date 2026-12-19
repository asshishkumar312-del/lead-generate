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
    <div className="min-h-screen flex flex-col bg-[#FAF9F5]">
      <TopBar activeTab="detail" />

      <main className="mx-auto w-full max-w-[940px] flex-1 px-4 py-8 sm:px-6 lg:px-8">
        {error ? (
          <div className="paper-card rounded-2xl p-6">
            <div className="flex items-center gap-2 font-semibold text-rose-700">
              <AlertCircle className="h-5 w-5" />
              We could not open this business
            </div>
            <p className="mt-2 text-[14px] text-[#4B4F5C]">{error}</p>
            <Link
              href="/runs"
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#111216] px-4 py-2 text-[14px] font-bold text-white"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to saved lists
            </Link>
          </div>
        ) : !lead ? (
          <div className="flex items-center justify-center py-24 text-[14px] text-[#4B4F5C]">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-emerald-600" />
            Opening this business...
          </div>
        ) : (
          <div>
            <div className="mb-5 flex items-center justify-between">
              <Link
                href={`/runs/${lead.run_id}`}
                className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#4B4F5C] hover:text-[#111216]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to the list
              </Link>
              {lead.run_context ? (
                <span className="text-[12px] text-[#5F6472]">
                  {lead.run_context.city}, {lead.run_context.country}
                </span>
              ) : null}
            </div>

            <div className="paper-card rounded-2xl p-6 sm:p-8">
              <OutreachStudio
                key={lead.id}
                lead={lead}
                onLeadUpdated={(updated) => setLead({ ...updated, peers: lead.peers })}
                showFullPageLink={false}
              />
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

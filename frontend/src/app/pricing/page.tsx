"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { CreditPacks } from "@/components/CreditPacks";
import { Calculator, ShieldCheck, Sparkles } from "lucide-react";
import { TopBar } from "@/components/TopBar";

export default function PricingPage() {
  const router = useRouter();
  const [weeklyLeads, setWeeklyLeads] = useState(150);
  const [dealValue, setDealValue] = useState(1200);
  const [replyRate, setReplyRate] = useState(8);

  const roi = useMemo(() => {
    const monthlyLeads = weeklyLeads * 4;
    const replies = Math.round(monthlyLeads * (replyRate / 100));
    const closedDeals = Math.max(1, Math.round(replies * 0.12));
    const revenue = closedDeals * dealValue;
    const hoursSaved = Math.round((monthlyLeads * 4.5) / 60);
    return { monthlyLeads, replies, closedDeals, revenue, hoursSaved };
  }, [weeklyLeads, dealValue, replyRate]);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F5] light-grid">
      <TopBar activeTab="pricing" />

      <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-14 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-700">
            Simple credit packs
          </span>
          <h1 className="mt-2 text-[34px] font-extrabold tracking-[-0.03em] text-[#111216] sm:text-[48px]">
            Pay once. Find new clients for months.
          </h1>
          <p className="mt-3 text-[15.5px] text-[#4B4F5C]">
            One credit is one business with its full contact details. No subscription, and credits never expire.
            Start with a free search, then sign up for 25 free credits.
          </p>
        </div>

        <div className="mt-10">
          <CreditPacks onPurchased={() => router.push("/account")} />
        </div>

        <section className="paper-card mt-16 rounded-2xl p-6 sm:p-10">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <div className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-blue-700">
                <Calculator className="h-4 w-4" />
                Outbound ROI Estimator
              </div>
              <h2 className="mt-2 text-[26px] font-extrabold tracking-[-0.02em] text-[#111216]">
                Calculate your monthly pipeline lift
              </h2>
              <p className="mt-1.5 text-[13.5px] text-[#4B4F5C]">
                Adjust your weekly prospecting cadence and average contract value to see hours saved and expected deal pipeline.
              </p>

              <div className="mt-6 space-y-5">
                <div>
                  <div className="flex justify-between text-[13px]">
                    <span className="font-medium text-[#272A34]">Leads outreached per week</span>
                    <span className="font-mono font-bold text-emerald-700">{weeklyLeads} leads</span>
                  </div>
                  <input
                    type="range"
                    min={25}
                    max={500}
                    step={25}
                    value={weeklyLeads}
                    onChange={(e) => setWeeklyLeads(Number(e.target.value))}
                    className="mt-2 w-full accent-emerald-600"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[13px]">
                    <span className="font-medium text-[#272A34]">Average customer deal value</span>
                    <span className="font-mono font-bold text-[#111216]">${dealValue.toLocaleString()}</span>
                  </div>
                  <input
                    type="range"
                    min={250}
                    max={5000}
                    step={250}
                    value={dealValue}
                    onChange={(e) => setDealValue(Number(e.target.value))}
                    className="mt-2 w-full accent-emerald-600"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[13px]">
                    <span className="font-medium text-[#272A34]">Expected positive reply rate</span>
                    <span className="font-mono font-bold text-blue-700">{replyRate}%</span>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={20}
                    step={1}
                    value={replyRate}
                    onChange={(e) => setReplyRate(Number(e.target.value))}
                    className="mt-2 w-full accent-blue-600"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-6">
              <div className="rounded-xl border border-[#E4E1D8] bg-[#FAF9F5] p-5">
                <span className="font-mono text-[10.5px] uppercase text-[#7C8190]">
                  Monthly Leads
                </span>
                <span className="mt-2 block font-mono text-[30px] font-bold text-[#111216]">
                  {roi.monthlyLeads.toLocaleString()}
                </span>
              </div>
              <div className="rounded-xl border border-[#E4E1D8] bg-[#FAF9F5] p-5">
                <span className="font-mono text-[10.5px] uppercase text-[#7C8190]">
                  Manual Hours Saved
                </span>
                <span className="mt-2 block font-mono text-[30px] font-bold text-blue-700">
                  {roi.hoursSaved} hrs
                </span>
              </div>
              <div className="rounded-xl border border-[#E4E1D8] bg-[#FAF9F5] p-5">
                <span className="font-mono text-[10.5px] uppercase text-[#7C8190]">
                  Est. Replies / Deals
                </span>
                <span className="mt-2 block font-mono text-[30px] font-bold text-[#111216]">
                  {roi.replies} · {roi.closedDeals}
                </span>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5">
                <span className="font-mono text-[10.5px] font-semibold uppercase text-emerald-800">
                  Est. Monthly Pipeline
                </span>
                <span className="mt-2 block font-mono text-[30px] font-bold text-emerald-700">
                  ${roi.revenue.toLocaleString()}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E4E1D8] bg-[#FAF9F5] px-4 py-3 sm:col-span-2">
                <span className="flex items-center gap-2 text-[12.5px] text-[#4B4F5C]">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  Ready to run your first live city search?
                </span>
                <button
                  type="button"
                  onClick={() => router.push("/workspace")}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-[12.5px] font-bold text-white hover:bg-emerald-700"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Launch Studio
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

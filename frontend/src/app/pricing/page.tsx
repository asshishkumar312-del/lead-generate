"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { CreditPacks } from "@/components/CreditPacks";
import { ShieldCheck } from "lucide-react";
import { TopBar } from "@/components/TopBar";

const CREDIT_RULES = [
  ["1 credit", "One business in full, saved in your account."],
  ["A search with no results", "Free. A search that fails is free too."],
  ["Lead Watch", "1 credit for each new business, never more than the limit you set. A check that finds nothing is free."],
  ["Messages, follow-ups, proposals", "No extra credits. The same goes for downloads and opening a business again."],
  ["Expiry", "Credits never expire, and nothing renews by itself."],
  ["Refunds", "A pack you have not used can be refunded in full within 7 days. A pack you have started using cannot."],
];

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
    <div className="min-h-screen flex flex-col bg-[#FAF9F5]">
      <TopBar activeTab="pricing" />

      <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-14 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h1 className="mt-2 text-[30px] font-extrabold leading-tight tracking-[-0.03em] text-[#111216] sm:text-[48px]">
            Credit packs, paid once
          </h1>
          <p className="mt-3 text-[15.5px] text-[#4B4F5C]">
            One credit is one business with its full contact details. No subscription, and credits never expire.
            Start with a free search, then sign up for 25 free credits.
          </p>
        </div>

        <div className="mt-10">
          <CreditPacks onPurchased={() => router.push("/account")} />
        </div>

        <section className="mx-auto mt-16 max-w-[900px]">
          <h2 className="text-[26px] font-extrabold tracking-[-0.02em] text-[#111216]">How credits work</h2>
          <dl className="mt-5 divide-y divide-[#E4E1D8] border-y border-[#E4E1D8]">
            {CREDIT_RULES.map(([what, rule]) => (
              <div key={what} className="grid gap-1 py-3.5 text-[15px] sm:grid-cols-[240px_1fr] sm:gap-6">
                <dt className="font-semibold text-[#111216]">{what}</dt>
                <dd className="text-[#4B4F5C]">{rule}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-[15px] text-[#4B4F5C]">
            The full rules are in the{" "}
            <Link href="/refunds" className="font-semibold text-emerald-800 underline underline-offset-2">
              refund policy
            </Link>
            .
          </p>
        </section>

        <section className="paper-card mt-16 rounded-2xl p-6 sm:p-10">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <h2 className="mt-2 text-[26px] font-extrabold tracking-[-0.02em] text-[#111216]">
                Estimate what it could bring
              </h2>
              <p className="mt-1.5 text-[14px] text-[#4B4F5C]">
                Move the sliders to match your work. This is a rough guess, not a promise.
              </p>

              <div className="mt-6 space-y-5">
                <div>
                  <div className="flex justify-between text-[14px]">
                    <span className="font-medium text-[#272A34]">Businesses you write to each week</span>
                    <span className="whitespace-nowrap font-bold text-emerald-700">{weeklyLeads}</span>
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
                  <div className="flex justify-between text-[14px]">
                    <span className="font-medium text-[#272A34]">What a new customer is worth</span>
                    <span className="font-bold text-[#111216]">${dealValue.toLocaleString()}</span>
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
                  <div className="flex justify-between text-[14px]">
                    <span className="font-medium text-[#272A34]">Share that reply with interest</span>
                    <span className="font-bold text-blue-700">{replyRate}%</span>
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
                <span className="text-[12px] text-[#5F6472]">
                  Businesses per month
                </span>
                <span className="mt-2 block text-[30px] font-bold text-[#111216]">
                  {roi.monthlyLeads.toLocaleString()}
                </span>
              </div>
              <div className="rounded-xl border border-[#E4E1D8] bg-[#FAF9F5] p-5">
                <span className="text-[12px] text-[#5F6472]">
                  Hours of copying saved
                </span>
                <span className="mt-2 block text-[30px] font-bold text-blue-700">
                  {roi.hoursSaved} hrs
                </span>
              </div>
              <div className="rounded-xl border border-[#E4E1D8] bg-[#FAF9F5] p-5">
                <span className="text-[12px] text-[#5F6472]">
                  Replies, then customers
                </span>
                <span className="mt-2 block text-[30px] font-bold text-[#111216]">
                  {roi.replies}, then {roi.closedDeals}
                </span>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5">
                <span className="text-[12px] font-semibold text-emerald-800">
                  Possible sales per month
                </span>
                <span className="mt-2 block text-[30px] font-bold text-emerald-700">
                  ${roi.revenue.toLocaleString()}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E4E1D8] bg-[#FAF9F5] px-4 py-3 sm:col-span-2">
                <span className="flex items-center gap-2 text-[13px] text-[#4B4F5C]">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  Try a search first. It is free.
                </span>
                <button
                  type="button"
                  onClick={() => router.push("/workspace")}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-[13px] font-bold text-white hover:bg-emerald-800"
                >
                                    Find leads
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

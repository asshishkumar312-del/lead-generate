"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowRight, Calculator, Check, CreditCard, Layers, ShieldCheck, Sparkles } from "lucide-react";
import { TopBar } from "@/components/TopBar";
import { getAuthToken, selectUserPlan } from "@/lib/api";
import type { PlanId } from "@/lib/types";

const TIERS: {
  id: PlanId;
  name: string;
  monthly: number;
  annual: number;
  quota: string;
  popular?: boolean;
  desc: string;
  items: string[];
}[] = [
  {
    id: "starter",
    name: "Starter",
    monthly: 29,
    annual: 23,
    quota: "500 credits / mo",
    desc: "Ideal for solo consultants & freelancers testing local outbound.",
    items: [
      "Unlocks all blurred leads in every list",
      "Full CSV & multi-tab Excel (.xlsx) exports",
      "WhatsApp international formatting",
      "Pre-written Email & WA outreach drafts",
    ],
  },
  {
    id: "growth",
    name: "Growth",
    monthly: 79,
    annual: 63,
    quota: "3,000 credits / mo",
    popular: true,
    desc: "Designed for agencies and B2B teams running daily campaigns.",
    items: [
      "Deep Owner & Contact Audit (contact & about pages)",
      "Visual Pipeline Board + 3-Day Follow-up sequences",
      "Outreach tone switcher & CRM tracking",
      "Missing-website & booking-gap filters",
    ],
  },
  {
    id: "agency_scale",
    name: "Agency Scale",
    monthly: 199,
    annual: 159,
    quota: "15,000 credits / mo",
    desc: "Built for outbound studios prospecting across multiple cities.",
    items: [
      "High-volume multi-city campaign searches",
      "Unlimited campaigns & saved workspaces",
      "Worldwide city checks & phone formatting",
      "Custom team sender identities & playbooks",
    ],
  },
];

export default function PricingPage() {
  const router = useRouter();
  const [annual, setAnnual] = useState(true);
  const [busyPlan, setBusyPlan] = useState<PlanId | null>(null);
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

  async function activateTier(planId: PlanId, name: string) {
    if (!getAuthToken()) {
      router.push(`/register?next=${encodeURIComponent("/pricing")}`);
      return;
    }
    setBusyPlan(planId);
    try {
      await selectUserPlan(planId, annual ? "annual" : "monthly");
      router.push("/account");
    } catch {
      try {
        window.localStorage.setItem("vantage_plan", `${name} Plan`);
      } catch {
        // ignore
      }
      router.push("/workspace");
    } finally {
      setBusyPlan(null);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F5] light-grid">
      <TopBar activeTab="pricing" />

      <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-14 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-700">
            Subscription &amp; ROI Calculator
          </span>
          <h1 className="mt-2 text-[34px] font-extrabold tracking-[-0.03em] text-[#111216] sm:text-[48px]">
            Plans engineered to pay for themselves on deal #1.
          </h1>
          <p className="mt-3 text-[15.5px] text-[#4B4F5C]">
            Start free with 25 trial credits (first 5 leads unlocked per campaign, remaining matches blurred), or unlock all leads below.
          </p>

          <div className="mx-auto mt-4 inline-flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50/90 px-4 py-2 text-[12.5px] text-amber-900">
            <CreditCard className="h-4 w-4 shrink-0 text-amber-700" />
            <span>
              <strong>Pre-Gateway Beta:</strong> Live payment checkout is coming soon — select any plan to activate credits instantly with no card required.
            </span>
          </div>

          <div className="mt-7 inline-flex items-center gap-2 rounded-full border border-[#E4E1D8] bg-white p-1.5 shadow-sm">
            <button
              type="button"
              onClick={() => setAnnual(false)}
              className={`rounded-full px-4 py-1.5 text-[12.5px] font-semibold transition-all ${
                !annual ? "bg-[#111216] text-white" : "text-[#4B4F5C] hover:text-[#111216]"
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setAnnual(true)}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-[12.5px] font-semibold transition-all ${
                annual ? "bg-emerald-600 text-white" : "text-[#4B4F5C] hover:text-[#111216]"
              }`}
            >
              Annual
              <span className="rounded bg-white/20 px-1.5 py-0.5 font-mono text-[10px]">
                -20%
              </span>
            </button>
          </div>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-3">
          {TIERS.map((tier) => (
            <div
              key={tier.name}
              className={`flex flex-col justify-between rounded-2xl p-7 ${
                tier.popular
                  ? "border-2 border-emerald-600 bg-white shadow-[0_24px_60px_-20px_rgba(5,150,105,0.22)]"
                  : "paper-card"
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <h2 className="text-[20px] font-bold text-[#111216]">{tier.name}</h2>
                  {tier.popular ? (
                    <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-white">
                      Recommended
                    </span>
                  ) : null}
                </div>
                <p className="mt-2 text-[13.5px] text-[#4B4F5C]">{tier.desc}</p>
                <div className="mt-6 flex items-baseline gap-1.5">
                  <span className="font-mono text-[44px] font-bold text-[#111216]">
                    ${annual ? tier.annual : tier.monthly}
                  </span>
                  <span className="text-[13px] text-[#7C8190]">/ mo</span>
                </div>
                <div className="mt-2 inline-flex items-center gap-1.5 rounded border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-mono text-[11.5px] font-semibold text-emerald-800">
                  <Layers className="h-3.5 w-3.5" />
                  {tier.quota}
                </div>
                <ul className="mt-6 space-y-3 border-t border-[#ECE9E0] pt-6">
                  {tier.items.map((item) => (
                    <li key={item} className="flex items-start gap-2.5 text-[13.5px] text-[#272A34]">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                disabled={busyPlan !== null}
                onClick={() => activateTier(tier.id, tier.name)}
                className={`mt-8 inline-flex w-full items-center justify-center gap-2 rounded-xl py-3 text-[13.5px] font-bold transition-all disabled:opacity-60 ${
                  tier.popular
                    ? "bg-emerald-600 text-white hover:bg-emerald-700"
                    : "border border-[#E4E1D8] bg-[#FAF9F5] text-[#111216] hover:border-[#111216]"
                }`}
              >
                {busyPlan === tier.id ? "Activating Plan..." : `Activate ${tier.name} Credits`}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          ))}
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
                  onClick={() => activateTier("growth", "Growth")}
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

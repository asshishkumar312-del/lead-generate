"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  Check,
  Coins,
  CreditCard,
  Loader2,
  LogOut,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Zap,
} from "lucide-react";
import { TopBar } from "@/components/TopBar";
import {
  clearAuthSession,
  fetchCurrentUser,
  getCachedUser,
  grantBetaCredits,
  selectUserPlan,
} from "@/lib/api";
import type { PlanId, UserAccount } from "@/lib/types";

const PLANS: {
  id: PlanId;
  name: string;
  price: string;
  credits: number;
  summary: string;
}[] = [
  {
    id: "free_trial",
    name: "Free Trial",
    price: "$0",
    credits: 25,
    summary: "25 trial credits · First 5 leads unlocked per list, rest blurred",
  },
  {
    id: "starter",
    name: "Starter",
    price: "$23/mo",
    credits: 500,
    summary: "500 credits · Unlocks all rows, Excel (.xlsx) & Deep-Scan",
  },
  {
    id: "growth",
    name: "Growth",
    price: "$63/mo",
    credits: 3000,
    summary: "3,000 credits · Pipeline Board, Sequences & full campaigns",
  },
  {
    id: "agency_scale",
    name: "Agency Scale",
    price: "$159/mo",
    credits: 15000,
    summary: "15,000 credits · High-volume multi-city team outbound",
  },
];

export default function AccountPage() {
  const router = useRouter();
  const [user, setUser] = useState<UserAccount | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const cached = getCachedUser();
    if (cached) setUser(cached);
    fetchCurrentUser()
      .then((fresh) => {
        setUser(fresh);
      })
      .finally(() => setLoading(false));
  }, []);

  async function handlePlanSwitch(planId: PlanId) {
    setBusy(true);
    setNotice(null);
    try {
      const res = await selectUserPlan(planId, "annual");
      setUser(res.user);
      setNotice(res.message);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Could not switch plan.");
    } finally {
      setBusy(false);
    }
  }

  async function handleTopup(amount: number) {
    setBusy(true);
    setNotice(null);
    try {
      const res = await grantBetaCredits(amount, "Manual beta credit allocation");
      setUser(res.user);
      setNotice(res.message);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Could not add credits.");
    } finally {
      setBusy(false);
    }
  }

  function handleLogout() {
    clearAuthSession();
    router.push("/");
  }

  const pctUsed =
    user && user.credits_total > 0
      ? Math.min(100, Math.round((user.credits_used / user.credits_total) * 100))
      : 0;

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F5] light-grid">
      <TopBar activeTab="home" />

      <main className="mx-auto w-full max-w-[1120px] flex-1 px-4 py-10 sm:px-6 lg:px-8">
        {loading ? (
          <div className="flex items-center justify-center py-24 text-[14px] text-[#4B4F5C]">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-emerald-600" />
            Loading account &amp; credits...
          </div>
        ) : !user ? (
          <div className="paper-card mx-auto max-w-lg rounded-3xl p-8 text-center">
            <h1 className="text-[24px] font-bold text-[#111216]">Sign in to view your credits</h1>
            <p className="mt-2 text-[14px] text-[#4B4F5C]">
              Create a free account to get 25 Free Trial lead credits or log in to manage your workspace plan.
            </p>
            <div className="mt-6 flex items-center justify-center gap-3">
              <Link
                href="/register?next=/account"
                className="rounded-xl bg-emerald-600 px-5 py-2.5 text-[13.5px] font-bold text-white hover:bg-emerald-700"
              >
                Create Free Account
              </Link>
              <Link
                href="/login?next=/account"
                className="rounded-xl border border-[#E4E1D8] bg-white px-5 py-2.5 text-[13.5px] font-semibold text-[#111216]"
              >
                Log In
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E4E1D8] pb-5">
              <div>
                <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-emerald-700">
                  Account, Plan &amp; Credits
                </span>
                <h1 className="mt-1 text-[28px] font-extrabold tracking-[-0.02em] text-[#111216]">
                  {user.name} ·{" "}
                  <span className="font-serif italic font-normal text-emerald-700">
                    {user.plan_label}
                  </span>
                </h1>
                <p className="mt-0.5 text-[13.5px] text-[#4B4F5C]">
                  {user.email} · {user.company || "Independent"}
                </p>
              </div>

              <div className="flex items-center gap-2.5">
                <Link
                  href="/workspace"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-[13px] font-bold text-white hover:bg-emerald-700"
                >
                  <Sparkles className="h-4 w-4" />
                  Open Lead Studio
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E1D8] bg-white px-3.5 py-2 text-[13px] font-semibold text-[#4B4F5C] hover:border-rose-300 hover:text-rose-700"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Log Out
                </button>
              </div>
            </div>

            {notice ? (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-[13.5px] font-medium text-emerald-900">
                <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-700" />
                <span>{notice}</span>
              </div>
            ) : null}

            {/* CREDIT METER */}
            <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
              <div className="paper-card rounded-2xl p-6 md:col-span-7">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#7C8190]">
                    <Coins className="h-4 w-4 text-emerald-600" />
                    Lead Credits Balance
                  </span>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-mono text-[11px] font-bold text-emerald-800">
                    {user.plan_label}
                  </span>
                </div>

                <div className="mt-4 flex items-baseline gap-2">
                  <span className="font-mono text-[40px] font-bold tabular-nums text-[#111216]">
                    {user.credits_remaining.toLocaleString()}
                  </span>
                  <span className="text-[14px] text-[#4B4F5C]">
                    credits remaining of {user.credits_total.toLocaleString()}
                  </span>
                </div>

                <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-[#ECE9E0]">
                  <div
                    className="h-full rounded-full bg-emerald-600 transition-all"
                    style={{ width: `${100 - pctUsed}%` }}
                  />
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-[#4B4F5C]">
                  <span>{user.credits_used.toLocaleString()} credits used</span>
                  <span>
                    {user.plan === "free_trial"
                      ? "Free Trial limit: 5 unlocked leads per list (extra leads appear blurred)"
                      : "All leads unlocked + multi-tab Excel (.xlsx) enabled"}
                  </span>
                </div>
              </div>

              <div className="paper-card flex flex-col justify-between rounded-2xl p-6 md:col-span-5">
                <div>
                  <span className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-amber-700">
                    <CreditCard className="h-4 w-4" />
                    Pre-Gateway Beta Access
                  </span>
                  <h2 className="mt-2 text-[18px] font-bold text-[#111216]">
                    Payment Gateway Integration Ready
                  </h2>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-[#4B4F5C]">
                    While Stripe / Razorpay checkout is queued for launch, you can switch plans below or claim bonus test credits to test unlocking blurred leads and Excel exports.
                  </p>
                </div>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleTopup(100)}
                  className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 py-2.5 text-[13px] font-bold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
                >
                  <Zap className="h-4 w-4" />
                  + Grant 100 Beta Credits
                </button>
              </div>
            </div>

            {/* PLAN SWITCHER */}
            <div className="paper-card rounded-2xl p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-[19px] font-bold text-[#111216]">
                    Switch Workspace Plan
                  </h2>
                  <p className="text-[13px] text-[#4B4F5C]">
                    Upgrading automatically unlocks any previously blurred business leads across your saved lists.
                  </p>
                </div>
                <Link href="/pricing" className="text-[12.5px] font-semibold text-blue-700 hover:underline">
                  View ROI Calculator →
                </Link>
              </div>

              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {PLANS.map((p) => {
                  const active = user.plan === p.id;
                  return (
                    <div
                      key={p.id}
                      className={`flex flex-col justify-between rounded-xl p-4 ${
                        active
                          ? "border-2 border-emerald-600 bg-emerald-50/40"
                          : "border border-[#E4E1D8] bg-[#FAF9F5]"
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="text-[15px] font-bold text-[#111216]">{p.name}</span>
                          <span className="font-mono text-[13px] font-bold text-emerald-700">
                            {p.price}
                          </span>
                        </div>
                        <div className="mt-1 font-mono text-[11px] font-semibold text-[#4B4F5C]">
                          {p.credits.toLocaleString()} credits
                        </div>
                        <p className="mt-2 text-[12px] leading-relaxed text-[#4B4F5C]">
                          {p.summary}
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={busy || active}
                        onClick={() => handlePlanSwitch(p.id)}
                        className={`mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-lg py-2 text-[12px] font-bold transition-all ${
                          active
                            ? "bg-emerald-600 text-white"
                            : "border border-[#E4E1D8] bg-white text-[#111216] hover:border-[#111216]"
                        }`}
                      >
                        {active ? (
                          <>
                            <Check className="h-3.5 w-3.5" /> Current Plan
                          </>
                        ) : (
                          <>
                            Activate {p.name}
                            <ArrowRight className="h-3.5 w-3.5" />
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Coins,
  CreditCard,
  Loader2,
  LogOut,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { TopBar } from "@/components/TopBar";
import {
  clearAuthSession,
  fetchCurrentUser,
  fetchPaymentHistory,
  getCachedUser,
} from "@/lib/api";
import { CreditPacks } from "@/components/CreditPacks";
import { EmailVerifyBanner } from "@/components/EmailVerifyBanner";
import { RecoveryKeyCard } from "@/components/RecoveryKeyCard";
import { formatMoney } from "@/lib/checkout";
import type { PaymentRecord, UserAccount } from "@/lib/types";

export default function AccountPage() {
  const router = useRouter();
  const [user, setUser] = useState<UserAccount | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);

  useEffect(() => {
    const cached = getCachedUser();
    if (cached) setUser(cached);
    fetchCurrentUser()
      .then((fresh) => {
        setUser(fresh);
      })
      .finally(() => setLoading(false));
    fetchPaymentHistory().then(setPayments).catch(() => undefined);
  }, []);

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
      <EmailVerifyBanner />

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
              Create a free account to get 25 free lead credits, or log in to see your credits and payments.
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
                {user.is_admin ? (
                  <Link
                    href="/admin"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-violet-200 bg-violet-50 px-3.5 py-2 text-[13px] font-semibold text-violet-700 hover:bg-violet-100"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Admin console
                  </Link>
                ) : null}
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
                      ? `Free account: top ${user.unlocked_per_run} leads of each search shown in full`
                      : "Every lead in full, Excel export and deep scan included"}
                  </span>
                </div>
              </div>

              <div className="paper-card rounded-2xl p-6 md:col-span-5">
                <span className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#7C8190]">
                  <CreditCard className="h-4 w-4 text-emerald-600" />
                  Payments
                </span>
                {payments.length === 0 ? (
                  <p className="mt-3 text-[13px] leading-relaxed text-[#4B4F5C]">
                    No payments yet. Credit packs are one-time payments through Razorpay, and the credits never expire.
                  </p>
                ) : (
                  <ul className="mt-3 divide-y divide-[#ECE9E0] text-[13px]">
                    {payments.map((p) => (
                      <li key={p.id} className="flex items-center justify-between gap-3 py-2">
                        <span className="text-[#111216]">
                          {p.credits.toLocaleString()} credits
                          <span className="block text-[11.5px] text-[#7C8190]">
                            {new Date(p.paid_at || p.created_at).toLocaleDateString()}
                            {p.razorpay_payment_id ? ` · ${p.razorpay_payment_id}` : ""}
                          </span>
                        </span>
                        <span className={p.status === "paid" ? "font-semibold text-emerald-700" : "text-rose-700"}>
                          {formatMoney(p.amount / 100, p.currency)} {p.status === "paid" ? "" : "· failed"}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <RecoveryKeyCard user={user} onUser={setUser} />

            {/* BUY CREDITS */}
            <div className="paper-card rounded-2xl p-6">
              <h2 className="text-[19px] font-bold text-[#111216]">Buy more credits</h2>
              <p className="text-[13px] text-[#4B4F5C]">
                Any pack shows every lead in full, including blurred leads in lists you already have.
              </p>
              <div className="mt-5">
                <CreditPacks
                  compact
                  onPurchased={(fresh, message) => {
                    setUser(fresh);
                    setNotice(message);
                    fetchPaymentHistory().then(setPayments).catch(() => undefined);
                  }}
                />
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

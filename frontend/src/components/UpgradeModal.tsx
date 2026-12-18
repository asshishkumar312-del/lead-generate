"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  Building2,
  Check,
  CreditCard,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  User,
  X,
  Zap,
} from "lucide-react";
import { loginUser, registerUser, selectUserPlan } from "@/lib/api";
import type { PlanId, UserAccount } from "@/lib/types";

interface UpgradeModalProps {
  open: boolean;
  onClose: () => void;
  lockedCount?: number;
  reason?: string;
  user: UserAccount | null;
  onUpgraded?: (user: UserAccount) => void;
}

const PAID_PLANS: {
  id: PlanId;
  name: string;
  price: number;
  credits: string;
  highlight?: boolean;
  perks: string[];
}[] = [
  {
    id: "starter",
    name: "Starter",
    price: 23,
    credits: "500 Lead Credits / mo",
    perks: [
      "Unlocks all blurred rows immediately",
      "Full CSV & multi-tab Excel (.xlsx) downloads",
      "Unlimited Deep-Scan website audits",
    ],
  },
  {
    id: "growth",
    name: "Growth",
    price: 63,
    credits: "3,000 Lead Credits / mo",
    highlight: true,
    perks: [
      "Everything in Starter + 6x lead volume",
      "Visual Pipeline Board + 3-Day Follow-up sequences",
      "Priority multi-city campaign searches",
    ],
  },
  {
    id: "agency_scale",
    name: "Agency Scale",
    price: 159,
    credits: "15,000 Lead Credits / mo",
    perks: [
      "High-volume client campaigns worldwide",
      "All workspace & export tools unlocked",
      "Team outreach playbooks included",
    ],
  },
];

export function UpgradeModal({
  open,
  onClose,
  lockedCount = 0,
  reason,
  user,
  onUpgraded,
}: UpgradeModalProps) {
  const [busyPlan, setBusyPlan] = useState<PlanId | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [authTab, setAuthTab] = useState<"register" | "login">("register");
  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authBusy, setAuthBusy] = useState(false);

  if (!open) return null;

  async function handleSelect(planId: PlanId) {
    setError(null);
    setBusyPlan(planId);
    try {
      const res = await selectUserPlan(planId, "annual");
      if (onUpgraded) onUpgraded(res.user);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not activate plan right now."
      );
    } finally {
      setBusyPlan(null);
    }
  }

  async function handleInlineAuth(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setAuthBusy(true);
    try {
      const res =
        authTab === "register"
          ? await registerUser({
              name: name.trim() || "Business Owner",
              company: company.trim() || "Independent",
              email,
              password,
            })
          : await loginUser({ email, password });
      if (onUpgraded) onUpgraded(res.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setAuthBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#111216]/55 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="paper-card relative max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-3xl p-6 sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="absolute right-5 top-5 rounded-lg border border-[#E4E1D8] bg-[#FAF9F5] p-1.5 text-[#4B4F5C] hover:text-[#111216]"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 font-mono text-[10.5px] font-semibold uppercase tracking-wider text-emerald-800">
          {!user ? (
            <>
              <Sparkles className="h-3.5 w-3.5" />
              25 Free Trial Credits Waiting
            </>
          ) : (
            <>
              <Lock className="h-3.5 w-3.5" />
              {lockedCount > 0
                ? `${lockedCount} Verified Leads Ready to Unlock`
                : "Unlock Full Vantage Access"}
            </>
          )}
        </div>

        <h2 className="mt-3 text-[24px] font-extrabold tracking-[-0.03em] text-[#111216] sm:text-[30px]">
          {reason ||
            (!user
              ? "Sign up free in 10 seconds to launch your search."
              : "Reveal every blurred phone, email, and Excel row instantly.")}
        </h2>

        {user ? (
          <>
            <p className="mt-2 text-[14px] leading-relaxed text-[#4B4F5C]">
              Free Trial accounts unlock the first 5 leads per campaign so you can verify quality first. Pick a plan below to reveal every locked lead right away.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-[12.5px] text-amber-900">
              <CreditCard className="h-4 w-4 shrink-0 text-amber-700" />
              <span>
                <strong>Beta Access Notice:</strong> Live Stripe / Razorpay checkout is coming soon. Activate any plan below now to grant instant credits to your account with no card required.
              </span>
            </div>
          </>
        ) : (
          <p className="mt-2 text-[14px] leading-relaxed text-[#4B4F5C]">
            Your search settings stay saved. Claim 25 Free Trial credits (first 5 unlocked leads per list, extra matches shown blurred) — no card required.
          </p>
        )}

        {error ? (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[13px] font-medium text-rose-700">
            {error}
          </div>
        ) : null}

        {!user ? (
          <div className="mt-6 rounded-2xl border border-[#E4E1D8] bg-[#FAF9F5] p-5 sm:p-6">
            <div className="mb-4 inline-flex rounded-xl border border-[#E4E1D8] bg-white p-1">
              <button
                type="button"
                onClick={() => {
                  setAuthTab("register");
                  setError(null);
                }}
                className={`rounded-lg px-4 py-1.5 text-[12.5px] font-bold transition-colors ${
                  authTab === "register"
                    ? "bg-emerald-600 text-white"
                    : "text-[#4B4F5C] hover:text-[#111216]"
                }`}
              >
                Create Free Account
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthTab("login");
                  setError(null);
                }}
                className={`rounded-lg px-4 py-1.5 text-[12.5px] font-bold transition-colors ${
                  authTab === "login"
                    ? "bg-[#111216] text-white"
                    : "text-[#4B4F5C] hover:text-[#111216]"
                }`}
              >
                I Already Have an Account
              </button>
            </div>

            <form onSubmit={handleInlineAuth} className="space-y-3">
              {authTab === "register" ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7C8190]" />
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Your full name *"
                      className="w-full rounded-xl border border-[#E4E1D8] bg-white py-2.5 pl-9 pr-3 text-[13.5px] text-[#111216] outline-none focus:border-emerald-600"
                    />
                  </div>
                  <div className="relative">
                    <Building2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7C8190]" />
                    <input
                      type="text"
                      value={company}
                      onChange={(e) => setCompany(e.target.value)}
                      placeholder="Company or Agency (optional)"
                      className="w-full rounded-xl border border-[#E4E1D8] bg-white py-2.5 pl-9 pr-3 text-[13.5px] text-[#111216] outline-none focus:border-emerald-600"
                    />
                  </div>
                </div>
              ) : null}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7C8190]" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Work email *"
                    className="w-full rounded-xl border border-[#E4E1D8] bg-white py-2.5 pl-9 pr-3 text-[13.5px] text-[#111216] outline-none focus:border-emerald-600"
                  />
                </div>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7C8190]" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={authTab === "register" ? "Password (min 6 chars) *" : "Password *"}
                    className="w-full rounded-xl border border-[#E4E1D8] bg-white py-2.5 pl-9 pr-3 text-[13.5px] text-[#111216] outline-none focus:border-emerald-600"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={authBusy}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-[14px] font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-60"
              >
                {authBusy
                  ? "Signing in..."
                  : authTab === "register"
                  ? "Claim 25 Free Credits & Continue"
                  : "Log In & Continue"}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
            {PAID_PLANS.map((plan) => (
              <div
                key={plan.id}
                className={`flex flex-col justify-between rounded-2xl p-5 ${
                  plan.highlight
                    ? "border-2 border-emerald-600 bg-white shadow-lg"
                    : "border border-[#E4E1D8] bg-[#FAF9F5]"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <h3 className="text-[17px] font-bold text-[#111216]">{plan.name}</h3>
                    {plan.highlight ? (
                      <span className="rounded-full bg-emerald-600 px-2 py-0.5 font-mono text-[9.5px] font-bold uppercase text-white">
                        Popular
                      </span>
                    ) : null}
                  </div>
                  <div className="mt-3 flex items-baseline gap-1">
                    <span className="font-mono text-[30px] font-bold text-[#111216]">
                      ${plan.price}
                    </span>
                    <span className="text-[12px] text-[#7C8190]">/ mo billed yearly</span>
                  </div>
                  <div className="mt-1.5 inline-block rounded bg-emerald-100 px-2 py-0.5 font-mono text-[10.5px] font-semibold text-emerald-800">
                    {plan.credits}
                  </div>
                  <ul className="mt-4 space-y-2 border-t border-[#E4E1D8] pt-3">
                    {plan.perks.map((p) => (
                      <li key={p} className="flex items-start gap-2 text-[12px] text-[#4B4F5C]">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        <span>{p}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  disabled={busyPlan !== null}
                  onClick={() => handleSelect(plan.id)}
                  className={`mt-5 inline-flex w-full items-center justify-center gap-1.5 rounded-xl py-2.5 text-[12.5px] font-bold transition-all disabled:opacity-60 ${
                    plan.highlight
                      ? "bg-emerald-600 text-white hover:bg-emerald-700"
                      : "bg-[#111216] text-white hover:bg-emerald-700"
                  }`}
                >
                  <Zap className="h-3.5 w-3.5" />
                  {busyPlan === plan.id ? "Activating..." : `Activate ${plan.name}`}
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="mt-5 flex items-center justify-between border-t border-[#ECE9E0] pt-4 text-[12px] text-[#7C8190]">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            All saved blurred leads unlock automatically once upgraded
          </span>
          <Link href="/pricing" onClick={onClose} className="font-semibold text-blue-700 hover:underline">
            Full Pricing &amp; ROI →
          </Link>
        </div>
      </div>
    </div>
  );
}

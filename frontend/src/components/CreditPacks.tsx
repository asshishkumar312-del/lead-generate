"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Layers, Loader2, ShieldCheck } from "lucide-react";
import { fetchBillingInfo, getAuthToken } from "@/lib/api";
import { buyCreditPack, formatMoney } from "@/lib/checkout";
import type { BillingInfo, CreditPack, Currency, UserAccount } from "@/lib/types";

/**
 * Everything a credit pack unlocks. Every line here is a feature that exists in
 * the app today; keep it that way (checked 2026-12-18).
 */
export const PACK_FEATURES = [
  "Every lead in full: name, phone, email, website and address",
  "1 credit shows 1 business in full. Credits never expire",
  "Excel file with leads, messages and a summary, plus CSV",
  "Deep website scan for owner names, emails and WhatsApp links",
  "What each business is missing, and what you could offer",
  "Email and WhatsApp messages in 3 tones, with two follow-ups",
  "A proposal with your own logo and prices",
  "Follow-up reminders and a board from new to won",
  "Skips businesses you already have, so every search brings new ones",
];

export const FREE_FEATURES = (info: Pick<BillingInfo, "free_signup_credits" | "free_unlocked_per_search" | "guest_max_leads">) => [
  `Try 1 search without an account (up to ${info.guest_max_leads} businesses)`,
  `${info.free_signup_credits} free credits when you sign up, no card needed`,
  `Up to 20 businesses per search, the top ${info.free_unlocked_per_search} shown in full`,
  "CSV export of the leads you can see",
];

const FALLBACK: BillingInfo = {
  packs: [
    { id: "starter", label: "Starter", credits: 200, blurb: "Try real outreach in one or two cities.", popular: false, prices: { INR: 199, USD: 5 } },
    { id: "growth", label: "Growth", credits: 600, blurb: "For freelancers and small agencies prospecting every week.", popular: true, prices: { INR: 499, USD: 12 } },
    { id: "agency", label: "Agency", credits: 1500, blurb: "For teams running campaigns across many cities.", popular: false, prices: { INR: 999, USD: 25 } },
  ],
  currencies: ["USD", "INR"],
  // Until the server answers: buttons work, and the server has the last word when one is pressed.
  checkout_enabled: true,
  test_mode: false,
  free_signup_credits: 25,
  free_unlocked_per_search: 5,
  guest_max_leads: 10,
};

export function useBillingInfo(): BillingInfo {
  const [info, setInfo] = useState<BillingInfo>(FALLBACK);
  useEffect(() => {
    fetchBillingInfo().then(setInfo).catch(() => undefined);
  }, []);
  return info;
}

export function CreditPacks({
  compact = false,
  onPurchased,
}: {
  compact?: boolean;
  onPurchased?: (user: UserAccount, message: string) => void;
}) {
  const router = useRouter();
  const info = useBillingInfo();
  // Dollars by default for everyone (same as Studio); rupees one click away.
  const [currency, setCurrency] = useState<Currency>("USD");
  const [busy, setBusy] = useState<CreditPack["id"] | null>(null);
  const [notice, setNotice] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  async function buy(pack: CreditPack) {
    setNotice(null);
    if (!getAuthToken()) {
      router.push(`/register?next=${encodeURIComponent("/pricing")}`);
      return;
    }
    setBusy(pack.id);
    try {
      const result = await buyCreditPack(pack.id, currency);
      if (result.status === "paid") {
        setNotice({ kind: "ok", text: result.message });
        onPurchased?.(result.user, result.message);
      } else if (result.status === "failed") {
        setNotice({ kind: "error", text: result.message });
      }
    } catch (err) {
      setNotice({ kind: "error", text: err instanceof Error ? err.message : "Could not start the payment." });
    } finally {
      setBusy(null);
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <div className="inline-flex items-center gap-1 rounded-full border border-[#E4E1D8] bg-white p-1 shadow-sm" role="group" aria-label="Currency">
          {info.currencies.map((cur) => (
            <button
              key={cur}
              type="button"
              aria-pressed={currency === cur}
              onClick={() => setCurrency(cur)}
              className={`rounded-full px-4 py-1.5 text-[13px] font-semibold transition-all ${
                currency === cur ? "bg-[#111216] text-white" : "text-[#4B4F5C] hover:text-[#111216]"
              }`}
            >
              {cur === "INR" ? "₹ INR" : "$ USD"}
            </button>
          ))}
        </div>
        <span className="text-[13px] text-[#5F6472]">One-time payment. No subscription.</span>
      </div>

      {info.test_mode ? (
        <p className="mx-auto mt-3 max-w-md rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-center text-[13px] text-amber-900">
          Test mode: payments use Razorpay test cards and no real money moves.
        </p>
      ) : null}

      <div className={`mt-6 grid gap-4 ${compact ? "sm:grid-cols-3" : "md:grid-cols-3"}`}>
        {info.packs.map((pack) => {
          const price = pack.prices[currency];
          const perLead = price / pack.credits;
          return (
            <div
              key={pack.id}
              className={`relative flex flex-col rounded-2xl border bg-white p-5 ${
                pack.popular ? "border-emerald-500 shadow-[0_18px_40px_-24px_rgba(16,122,87,0.55)]" : "border-[#E4E1D8]"
              }`}
            >
              {pack.popular ? (
                <span className="absolute -top-2.5 right-4 rounded-full bg-emerald-700 px-2.5 py-0.5 text-[12px] font-semibold text-white">
                  Best value
                </span>
              ) : null}
              <h3 className="text-[17px] font-bold text-[#111216]">{pack.label}</h3>
              {!compact ? <p className="mt-1 text-[14px] text-[#4B4F5C]">{pack.blurb}</p> : null}
              <p className="mt-4 flex items-baseline gap-1.5">
                <span className="text-[34px] font-extrabold tracking-[-0.03em] text-[#111216]">{formatMoney(price, currency)}</span>
                <span className="text-[13px] text-[#5F6472]">one time</span>
              </p>
              <p className="mt-2 inline-flex w-fit items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[13px] font-semibold text-emerald-800">
                <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                {pack.credits.toLocaleString("en-IN")} credits
              </p>
              <p className="mt-1.5 text-[12px] text-[#5F6472]">
                About {currency === "INR" ? `₹${perLead.toFixed(2)}` : `${(perLead * 100).toFixed(1)}¢`} per business
              </p>
              <button
                type="button"
                onClick={() => buy(pack)}
                disabled={busy !== null || !info.checkout_enabled}
                className={`mt-5 inline-flex h-11 items-center justify-center gap-2 rounded-xl text-[14px] font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-60 ${
                  pack.popular
                    ? "bg-emerald-700 text-white hover:bg-emerald-800"
                    : "border border-[#E4E1D8] bg-[#FAF9F5] text-[#111216] hover:bg-[#F3F1EA]"
                }`}
              >
                {busy === pack.id ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                {info.checkout_enabled ? `Buy ${pack.label}` : "Payments are paused"}
              </button>
            </div>
          );
        })}
      </div>

      {notice ? (
        <p
          role="status"
          className={`mt-4 rounded-lg px-3 py-2 text-center text-[14px] ${
            notice.kind === "ok" ? "border border-emerald-200 bg-emerald-50 text-emerald-900" : "border border-red-200 bg-red-50 text-red-800"
          }`}
        >
          {notice.text}
        </p>
      ) : null}

      {!compact ? (
        <div className="mt-8 grid gap-6 rounded-2xl border border-[#E4E1D8] bg-white p-6 md:grid-cols-2">
          <div>
            <p className="text-[13px] font-semibold text-emerald-700">Every pack includes</p>
            <ul className="mt-3 space-y-2">
              {PACK_FEATURES.map((f) => (
                <li key={f} className="flex gap-2 text-[14px] text-[#111216]">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                  {f}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="text-[13px] font-semibold text-[#5F6472]">Free</p>
            <ul className="mt-3 space-y-2">
              {FREE_FEATURES(info).map((f) => (
                <li key={f} className="flex gap-2 text-[14px] text-[#4B4F5C]">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#5F6472]" aria-hidden="true" />
                  {f}
                </li>
              ))}
            </ul>
            <p className="mt-5 flex gap-2 text-[13px] text-[#5F6472]">
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              Secure payment by Razorpay (cards, UPI, net banking). We never see your card details.
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}

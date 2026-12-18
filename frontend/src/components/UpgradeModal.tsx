"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  Building2,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  User,
  X,
} from "lucide-react";
import { loginUser, registerUser } from "@/lib/api";
import { CreditPacks } from "./CreditPacks";
import type { UserAccount } from "@/lib/types";

interface UpgradeModalProps {
  open: boolean;
  onClose: () => void;
  lockedCount?: number;
  reason?: string;
  user: UserAccount | null;
  onUpgraded?: (user: UserAccount) => void;
}

export function UpgradeModal({
  open,
  onClose,
  lockedCount = 0,
  reason,
  user,
  onUpgraded,
}: UpgradeModalProps) {
  const [error, setError] = useState<string | null>(null);

  const [authTab, setAuthTab] = useState<"register" | "login">("register");
  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authBusy, setAuthBusy] = useState(false);

  if (!open) return null;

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
              25 Free Credits Waiting
            </>
          ) : (
            <>
              <Lock className="h-3.5 w-3.5" />
              {lockedCount > 0
                ? `${lockedCount} More Leads Ready to Unlock`
                : "Unlock Full Toolyconvert Leads Access"}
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
              Free accounts show the top 5 leads of each search in full. Buy any credit pack to see every lead,
              including the ones already found. One-time payment, credits never expire.
            </p>
          </>
        ) : (
          <p className="mt-2 text-[14px] leading-relaxed text-[#4B4F5C]">
            Your search settings stay saved. Sign up for 25 free credits (the top 5 leads of each search shown in full). No card needed.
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
          <div className="mt-6">
            <CreditPacks
              compact
              onPurchased={(fresh) => {
                if (onUpgraded) onUpgraded(fresh);
                onClose();
              }}
            />
          </div>
        )}

        <div className="mt-5 flex items-center justify-between border-t border-[#ECE9E0] pt-4 text-[12px] text-[#7C8190]">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            Blurred leads you already found unlock as soon as you buy a pack
          </span>
          <Link href="/pricing" onClick={onClose} className="font-semibold text-blue-700 hover:underline">
            See pricing →
          </Link>
        </div>
      </div>
    </div>
  );
}

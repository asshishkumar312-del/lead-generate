"use client";

import Link from "next/link";
import { useState } from "react";
import {
  Building2,
  Lock,
  Mail,
  ShieldCheck,
  User,
  X,
} from "lucide-react";
import { GoogleButton } from "@/components/GoogleButton";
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
              website: new FormData(e.currentTarget as HTMLFormElement).get("website")?.toString() || "",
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
        className="paper-card relative max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-3xl p-5 sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="absolute right-5 top-5 flex h-10 w-10 items-center justify-center rounded-lg border border-[#E4E1D8] bg-[#FAF9F5] p-1.5 text-[#4B4F5C] hover:text-[#111216]"
        >
          <X className="h-4 w-4" />
        </button>

        <h2 className="pr-10 text-[22px] leading-tight font-extrabold tracking-[-0.03em] text-[#111216] sm:text-[30px]">
          {reason ||
            (!user
              ? "Create a free account to run your search"
              : "See every business in full")}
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
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[14px] font-medium text-rose-700">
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
                className={`rounded-lg px-4 py-1.5 text-[13px] font-bold transition-colors ${
                  authTab === "register"
                    ? "bg-emerald-700 text-white"
                    : "text-[#4B4F5C] hover:text-[#111216]"
                }`}
              >
                Sign up
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthTab("login");
                  setError(null);
                }}
                className={`rounded-lg px-4 py-1.5 text-[13px] font-bold transition-colors ${
                  authTab === "login"
                    ? "bg-[#111216] text-white"
                    : "text-[#4B4F5C] hover:text-[#111216]"
                }`}
              >
                Log in
              </button>
            </div>

            <div className="-mt-5 mb-4">
              <GoogleButton next="/workspace" />
            </div>

            <form onSubmit={handleInlineAuth} className="relative space-y-3">
              {/* People never see this field; sign-up robots fill it in. */}
              <input name="website" type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" className="sr-only" />
              {authTab === "register" ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5F6472]" />
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Your full name *"
                      className="w-full rounded-xl border border-[#E4E1D8] bg-white py-2.5 pl-9 pr-3 text-[14px] text-[#111216] outline-none focus:border-emerald-600"
                    />
                  </div>
                  <div className="relative">
                    <Building2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5F6472]" />
                    <input
                      type="text"
                      value={company}
                      onChange={(e) => setCompany(e.target.value)}
                      placeholder="Company or Agency (optional)"
                      className="w-full rounded-xl border border-[#E4E1D8] bg-white py-2.5 pl-9 pr-3 text-[14px] text-[#111216] outline-none focus:border-emerald-600"
                    />
                  </div>
                </div>
              ) : null}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5F6472]" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Work email *"
                    className="w-full rounded-xl border border-[#E4E1D8] bg-white py-2.5 pl-9 pr-3 text-[14px] text-[#111216] outline-none focus:border-emerald-600"
                  />
                </div>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5F6472]" />
                  <input
                    type="password"
                    required
                    minLength={authTab === "register" ? 8 : 1}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={authTab === "register" ? "Password (at least 8 characters) *" : "Password *"}
                    className="w-full rounded-xl border border-[#E4E1D8] bg-white py-2.5 pl-9 pr-3 text-[14px] text-[#111216] outline-none focus:border-emerald-600"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={authBusy}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 py-3 text-[14px] font-bold text-white shadow-sm hover:bg-emerald-800 disabled:opacity-60"
              >
                {authBusy
                  ? "Signing in..."
                  : authTab === "register"
                  ? "Create account and continue"
                  : "Log in and continue"}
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

        <div className="mt-5 flex items-center justify-between border-t border-[#ECE9E0] pt-4 text-[13px] text-[#5F6472]">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            Blurred leads you already found unlock as soon as you buy a pack
          </span>
          <Link href="/pricing" onClick={onClose} className="font-semibold shrink-0 text-emerald-700 underline">
            See pricing
          </Link>
        </div>
      </div>
    </div>
  );
}

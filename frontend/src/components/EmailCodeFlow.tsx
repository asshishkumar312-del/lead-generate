"use client";

import Link from "next/link";
import { safeNext } from "@/lib/safeNext";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { ArrowRight, KeyRound, Lock, Mail } from "lucide-react";
import { loginWithCode, requestEmailCode, resetPassword } from "@/lib/api";

const input =
  "w-full rounded-xl border border-[#E4E1D8] bg-[#FAF9F5] py-2.5 pl-10 pr-3.5 text-[14px] text-[#111216] outline-none focus:border-emerald-600 focus:bg-white";

/** Two steps: email -> 6-digit code (plus a new password when resetting). */
export function EmailCodeFlow({ mode }: { mode: "login" | "reset" }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = safeNext(searchParams.get("next"));
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const title = mode === "reset" ? "Reset your password" : "Sign in with an email code";

  async function sendCode(e?: React.FormEvent) {
    e?.preventDefault();
    setError(null);
    setBusy(true);
    try {
      setInfo(await requestEmailCode(mode, email));
      setStep("code");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send the code.");
    } finally {
      setBusy(false);
    }
  }

  async function submitCode(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mode === "reset") await resetPassword(email, code, password);
      else await loginWithCode(email, code);
      router.push(nextUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "That did not work. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-[460px] px-4 py-14">
      <form onSubmit={step === "email" ? sendCode : submitCode} className="paper-card rounded-3xl p-6 sm:p-8">
        <h1 className="text-[22px] font-bold text-[#111216]">{title}</h1>
        <p className="mt-1 text-[14px] text-[#4B4F5C]">
          {step === "email"
            ? "Enter the email you signed up with. We will send you a 6-digit code."
            : mode === "reset"
              ? "Enter the code from the email and choose a new password. Other devices will be signed out."
              : "Enter the code from the email to sign in."}
        </p>

        {error ? (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[14px] font-medium text-rose-700">
            {error}
          </div>
        ) : null}
        {info && step === "code" && !error ? (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-[14px] text-emerald-800">
            {info}
          </div>
        ) : null}

        <div className="mt-6 space-y-4">
          <div>
            <label className="block text-[13px] font-semibold text-[#111216]" htmlFor="ec-email">
              Email
            </label>
            <div className="relative mt-1.5">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5F6472]" />
              <input
                id="ec-email"
                type="email"
                required
                autoComplete="email"
                readOnly={step === "code"}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className={input}
              />
            </div>
          </div>

          {step === "code" ? (
            <>
              <div>
                <label className="block text-[13px] font-semibold text-[#111216]" htmlFor="ec-code">
                  6-digit code
                </label>
                <div className="relative mt-1.5">
                  <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5F6472]" />
                  <input
                    id="ec-code"
                    required
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="\d{6}"
                    maxLength={6}
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                    placeholder="123456"
                    className={`${input} `}
                  />
                </div>
              </div>
              {mode === "reset" ? (
                <div>
                  <label className="block text-[13px] font-semibold text-[#111216]" htmlFor="ec-password">
                    New password (at least 8 characters)
                  </label>
                  <div className="relative mt-1.5">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5F6472]" />
                    <input
                      id="ec-password"
                      type="password"
                      required
                      minLength={8}
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className={input}
                    />
                  </div>
                </div>
              ) : null}
            </>
          ) : null}
        </div>

        <button
          type="submit"
          disabled={busy}
          className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 py-3 text-[14px] font-bold text-white shadow-sm transition-colors hover:bg-emerald-800 disabled:opacity-60"
        >
          {busy
            ? "Please wait..."
            : step === "email"
              ? "Email me a code"
              : mode === "reset"
                ? "Save new password and sign in"
                : "Sign in"}
          <ArrowRight className="h-4 w-4" />
        </button>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[14px]">
          {step === "code" ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setCode("");
                sendCode();
              }}
              className="font-semibold text-emerald-700 hover:underline disabled:opacity-50"
            >
              Send a new code
            </button>
          ) : (
            <span />
          )}
          <Link href="/login" className="font-semibold text-[#4B4F5C] hover:text-[#111216] hover:underline">
            Back to log in
          </Link>
        </div>
        <p className="mt-4 text-[13px] text-[#6B6F7B]">
          No email after a few minutes? Check spam, or write to support@toolyconvert.com.
        </p>
      </form>
    </div>
  );
}

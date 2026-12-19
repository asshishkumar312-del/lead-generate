"use client";

import Link from "next/link";
import { safeNext } from "@/lib/safeNext";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowRight, KeyRound, Lock, Mail } from "lucide-react";
import { EmailCodeFlow } from "@/components/EmailCodeFlow";
import { RecoveryKeyPanel } from "@/components/RecoveryKeyPanel";
import { fetchAuthOptions, recoverWithKey, resetPassword } from "@/lib/api";

type Method = "key" | "support" | "email";

const input =
  "w-full rounded-xl border border-[#E4E1D8] bg-[#FAF9F5] py-2.5 pl-10 pr-3.5 text-[14px] text-[#111216] outline-none focus:border-emerald-600 focus:bg-white";
const label = "block text-[13px] font-semibold text-[#111216]";
const icon = "pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5F6472]";

/**
 * Password reset without needing email: the recovery key saved at sign-up, or
 * a one-time code from support. Email codes appear only when email sending is on.
 */
export function ForgotPasswordFlow() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = safeNext(searchParams.get("next"));
  const [emailCodes, setEmailCodes] = useState(false);
  const [method, setMethod] = useState<Method>("key");
  const [email, setEmail] = useState("");
  const [secret, setSecret] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [newKey, setNewKey] = useState<string | null>(null);

  useEffect(() => {
    fetchAuthOptions().then((o) => setEmailCodes(o.email_codes));
  }, []);

  if (newKey) {
    return (
      <div className="mx-auto w-full max-w-[520px] px-4 py-14">
        <p className="mb-4 text-center text-[14px] font-semibold text-emerald-700">
          Password changed. You are signed in, and other devices were signed out.
        </p>
        <RecoveryKeyPanel
          recoveryKey={newKey}
          email={email}
          title="Your old recovery key was used up. Save this new one"
          continueLabel="Find leads"
          onDone={() => router.push(nextUrl)}
        />
      </div>
    );
  }

  if (method === "email") {
    return (
      <div>
        <EmailCodeFlow mode="reset" />
        <p className="-mt-8 pb-10 text-center text-[14px]">
          <button onClick={() => setMethod("key")} className="font-semibold text-emerald-700 hover:underline">
            Use my recovery key instead
          </button>
        </p>
      </div>
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (method === "key") {
        const res = await recoverWithKey(email, secret, password);
        setNewKey(res.recovery_key);
      } else {
        await resetPassword(email, secret, password);
        router.push(nextUrl);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "That did not work. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const tabs: { id: Method; label: string }[] = [
    { id: "key", label: "Recovery key" },
    { id: "support", label: "Code from support" },
    ...(emailCodes ? [{ id: "email" as Method, label: "Email me a code" }] : []),
  ];

  return (
    <div className="mx-auto w-full max-w-[460px] px-4 py-14">
      <form onSubmit={submit} className="paper-card rounded-3xl p-6 sm:p-8">
        <h1 className="text-[22px] font-bold text-[#111216]">Reset your password</h1>
        <div className="mt-4 flex flex-wrap gap-1.5">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setMethod(t.id);
                setSecret("");
                setError(null);
              }}
              className={`rounded-full px-3 py-1 text-[13px] font-semibold ${
                method === t.id ? "bg-[#111216] text-white" : "bg-[#F2F0EA] text-[#4B4F5C] hover:text-[#111216]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <p className="mt-3 text-[14px] text-[#4B4F5C]">
          {method === "key"
            ? "Enter your email and the recovery key you saved when you signed up (it looks like ABCDE-FGHJK-LMNPQ-RSTUV)."
            : "Lost your recovery key? Email support@toolyconvert.com from your account's email address. We will reply with an 8-digit code that works for 24 hours."}
        </p>

        {error ? (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[14px] font-medium text-rose-700">
            {error}
          </div>
        ) : null}

        <div className="mt-5 space-y-4">
          <div>
            <label className={label} htmlFor="fp-email">
              Email
            </label>
            <div className="relative mt-1.5">
              <Mail className={icon} />
              <input
                id="fp-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className={input}
              />
            </div>
          </div>
          <div>
            <label className={label} htmlFor="fp-secret">
              {method === "key" ? "Recovery key" : "8-digit code from support"}
            </label>
            <div className="relative mt-1.5">
              <KeyRound className={icon} />
              <input
                id="fp-secret"
                required
                autoComplete="off"
                spellCheck={false}
                value={secret}
                onChange={(e) =>
                  setSecret(method === "key" ? e.target.value.toUpperCase() : e.target.value.replace(/\D/g, ""))
                }
                inputMode={method === "key" ? "text" : "numeric"}
                maxLength={method === "key" ? 40 : 8}
                placeholder={method === "key" ? "ABCDE-FGHJK-LMNPQ-RSTUV" : "12345678"}
                className={`${input} font-mono `}
              />
            </div>
          </div>
          <div>
            <label className={label} htmlFor="fp-password">
              New password (at least 8 characters)
            </label>
            <div className="relative mt-1.5">
              <Lock className={icon} />
              <input
                id="fp-password"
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
        </div>

        <button
          type="submit"
          disabled={busy}
          className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 py-3 text-[14px] font-bold text-white shadow-sm transition-colors hover:bg-emerald-800 disabled:opacity-60"
        >
          {busy ? "Please wait..." : "Save new password and sign in"}
          <ArrowRight className="h-4 w-4" />
        </button>
        <div className="mt-4 text-right text-[14px]">
          <Link href="/login" className="font-semibold text-[#4B4F5C] hover:text-[#111216] hover:underline">
            Back to log in
          </Link>
        </div>
      </form>
    </div>
  );
}

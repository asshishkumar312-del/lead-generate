"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Lock,
  Mail,
  Sparkles,
  User,
} from "lucide-react";
import { TopBar } from "@/components/TopBar";
import { registerUser } from "@/lib/api";
import { RecoveryKeyPanel } from "@/components/RecoveryKeyPanel";

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = searchParams.get("next") || "/workspace";

  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recoveryKey, setRecoveryKey] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await registerUser({
        name,
        company: company || "Independent",
        email,
        password,
      });
      if (res.recovery_key) setRecoveryKey(res.recovery_key);
      else router.push(nextUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed.");
    } finally {
      setBusy(false);
    }
  }

  if (recoveryKey) {
    return (
      <div className="mx-auto w-full max-w-[520px] px-4 py-12">
        <p className="mb-4 text-center text-[14px] font-semibold text-emerald-700">
          Your account is ready, with 25 free lead credits.
        </p>
        <RecoveryKeyPanel
          recoveryKey={recoveryKey}
          email={email}
          continueLabel="Continue to Lead Studio"
          onDone={() => router.push(nextUrl)}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto grid w-full max-w-[1040px] grid-cols-1 gap-8 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:px-8">
      <div className="flex flex-col justify-center lg:col-span-6">
        <div className="inline-flex w-fit items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 font-mono text-[10.5px] font-semibold uppercase tracking-wider text-emerald-800">
          <Sparkles className="h-3.5 w-3.5" />
          Start Free · No Credit Card Required
        </div>
        <h1 className="mt-4 text-[34px] font-extrabold leading-tight tracking-[-0.03em] text-[#111216] sm:text-[42px]">
          Start with{" "}
          <span className="font-serif italic font-normal text-emerald-700">
            25 free lead credits
          </span>{" "}
          in 10 seconds.
        </h1>
        <p className="mt-3 text-[15px] leading-relaxed text-[#4B4F5C]">
          Search any city for local business prospects, see the top 5 leads of each search in full for free, and buy a credit pack only when you need more.
        </p>

        <div className="mt-6 rounded-2xl border border-[#E4E1D8] bg-white p-5">
          <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
            Included with your free account
          </div>
          <ul className="mt-3 space-y-2.5 text-[13.5px] text-[#272A34]">
            {[
              "25 free lead credits added automatically",
              "Unlock first 5 business contacts per search + preview remaining blurred matches",
              "Personalized WhatsApp, Email & 3-day follow-up generator",
              "Buy one-time credit packs from $5 when you need more",
            ].map((line) => (
              <li key={line} className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="lg:col-span-6">
        <form onSubmit={handleSubmit} className="paper-card rounded-3xl p-6 sm:p-8">
          <h2 className="text-[22px] font-bold text-[#111216]">Create your Toolyconvert Leads account</h2>
          <p className="mt-1 text-[13px] text-[#4B4F5C]">
            Already have an account?{" "}
            <Link
              href={`/login?next=${encodeURIComponent(nextUrl)}`}
              className="font-semibold text-emerald-700 hover:underline"
            >
              Log in here
            </Link>
          </p>

          {error ? (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[13px] font-medium text-rose-700">
              {error}
            </div>
          ) : null}

          <div className="mt-5 space-y-3.5">
            <div>
              <label className="block text-[12px] font-semibold text-[#111216]">
                Full Name
              </label>
              <div className="relative mt-1">
                <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7C8190]" />
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Sarah Jenkins"
                  className="w-full rounded-xl border border-[#E4E1D8] bg-[#FAF9F5] py-2.5 pl-10 pr-3.5 text-[14px] text-[#111216] outline-none focus:border-emerald-600 focus:bg-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-[#111216]">
                Business / Agency Name
              </label>
              <div className="relative mt-1">
                <Building2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7C8190]" />
                <input
                  type="text"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="Northline Digital (or Personal)"
                  className="w-full rounded-xl border border-[#E4E1D8] bg-[#FAF9F5] py-2.5 pl-10 pr-3.5 text-[14px] text-[#111216] outline-none focus:border-emerald-600 focus:bg-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-[#111216]">
                Email Address
              </label>
              <div className="relative mt-1">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7C8190]" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="sarah@northline.co"
                  className="w-full rounded-xl border border-[#E4E1D8] bg-[#FAF9F5] py-2.5 pl-10 pr-3.5 text-[14px] text-[#111216] outline-none focus:border-emerald-600 focus:bg-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-[#111216]">
                Password <span className="font-normal text-[#7C8190]">(min 6 characters)</span>
              </label>
              <div className="relative mt-1">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7C8190]" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create a strong password"
                  className="w-full rounded-xl border border-[#E4E1D8] bg-[#FAF9F5] py-2.5 pl-10 pr-3.5 text-[14px] text-[#111216] outline-none focus:border-emerald-600 focus:bg-white"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-[14px] font-bold text-white shadow-sm transition-colors hover:bg-emerald-700 disabled:opacity-60"
          >
            {busy ? "Creating account..." : "Create Free Account & Claim 25 Credits"}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F5] light-grid">
      <TopBar activeTab="home" />
      <main className="flex-1">
        <Suspense fallback={<div className="py-20 text-center text-sm text-[#4B4F5C]">Loading...</div>}>
          <RegisterForm />
        </Suspense>
      </main>
    </div>
  );
}

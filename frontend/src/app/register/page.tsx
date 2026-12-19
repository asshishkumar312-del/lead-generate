"use client";

import Link from "next/link";
import { GoogleButton } from "@/components/GoogleButton";
import { safeNext } from "@/lib/safeNext";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import {
  Building2,
  CheckCircle2,
  Lock,
  Mail,
  User,
} from "lucide-react";
import { TopBar } from "@/components/TopBar";
import { registerUser } from "@/lib/api";
import { RecoveryKeyPanel } from "@/components/RecoveryKeyPanel";

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = safeNext(searchParams.get("next"));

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
        website: new FormData(e.currentTarget as HTMLFormElement).get("website")?.toString() || "",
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
      <div className="mx-auto w-full max-w-[520px] px-4 py-8 sm:py-12">
        <p className="mb-4 text-center text-[14px] font-semibold text-emerald-700">
          Your account is ready, with 25 free lead credits.
        </p>
        <RecoveryKeyPanel
          recoveryKey={recoveryKey}
          email={email}
          continueLabel="Find leads"
          onDone={() => router.push(nextUrl)}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto grid w-full max-w-[1040px] grid-cols-1 gap-8 px-4 py-8 sm:py-12 sm:px-6 lg:grid-cols-12 lg:px-8">
      <div className="order-2 flex flex-col justify-center lg:order-1 lg:col-span-6">
        <h1 className="text-[28px] font-extrabold leading-tight tracking-[-0.03em] text-[#111216] sm:text-[40px]">
          Sign up and get 25 free credits
        </h1>
        <p className="mt-3 text-[15px] leading-relaxed text-[#4B4F5C]">
          No card needed. Free searches show the top 5 businesses in full.
        </p>

        <div className="mt-6 rounded-2xl border border-[#E4E1D8] bg-white p-5">
          <div className="text-[12px] font-semibold text-emerald-700">
            Included with your free account
          </div>
          <ul className="mt-3 space-y-2.5 text-[14px] text-[#272A34]">
            {[
              "25 free credits, added at once",
              "The top 5 businesses of each search in full",
              "A WhatsApp and email message for each one",
              "Credit packs from $5 if you need more",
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
        <form onSubmit={handleSubmit} className="paper-card relative rounded-3xl p-6 sm:p-8">
          {/* People never see this field; sign-up robots fill it in. */}
          <input name="website" type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" className="sr-only" />
          <h2 className="text-[22px] font-bold text-[#111216]">Create your account</h2>
          <p className="mt-1 text-[14px] text-[#4B4F5C]">
            Already have an account?{" "}
            <Link
              href={`/login?next=${encodeURIComponent(nextUrl)}`}
              className="font-semibold text-emerald-700 hover:underline"
            >
              Log in here
            </Link>
          </p>

          {error ? (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[14px] font-medium text-rose-700">
              {error}
            </div>
          ) : null}

          <GoogleButton next={nextUrl} />

          <div className="mt-5 space-y-3.5">
            <div>
              <label className="block text-[13px] font-semibold text-[#111216]">
                Your name
              </label>
              <div className="relative mt-1">
                <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5F6472]" />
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
              <label className="block text-[13px] font-semibold text-[#111216]">
                Business name
              </label>
              <div className="relative mt-1">
                <Building2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5F6472]" />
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
              <label className="block text-[13px] font-semibold text-[#111216]">
                Email
              </label>
              <div className="relative mt-1">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5F6472]" />
                <input
                  type="email"
                autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="sarah@northline.co"
                  className="w-full rounded-xl border border-[#E4E1D8] bg-[#FAF9F5] py-2.5 pl-10 pr-3.5 text-[14px] text-[#111216] outline-none focus:border-emerald-600 focus:bg-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-[13px] font-semibold text-[#111216]">
                Password <span className="font-normal text-[#5F6472]">(at least 8 characters)</span>
              </label>
              <div className="relative mt-1">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5F6472]" />
                <input
                  type="password"
                autoComplete="new-password"
                  required
                  minLength={8}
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
            className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 py-3 text-[14px] font-bold text-white shadow-sm transition-colors hover:bg-emerald-800 disabled:opacity-60"
          >
            {busy ? "Creating account..." : "Create account"}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F5]">
      <TopBar activeTab="info" />
      <main className="flex-1">
        <Suspense fallback={<div className="py-20 text-center text-sm text-[#4B4F5C]">Loading...</div>}>
          <RegisterForm />
        </Suspense>
      </main>
    </div>
  );
}

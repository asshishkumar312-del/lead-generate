"use client";

import Link from "next/link";
import { GoogleButton } from "@/components/GoogleButton";
import { safeNext } from "@/lib/safeNext";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { CheckCircle2, Lock, Mail } from "lucide-react";
import { TopBar } from "@/components/TopBar";
import { fetchAuthOptions, loginUser } from "@/lib/api";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = safeNext(searchParams.get("next"));

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [emailCodes, setEmailCodes] = useState(false);

  useEffect(() => {
    fetchAuthOptions().then((o) => setEmailCodes(o.email_codes));
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await loginUser({ email, password });
      router.push(nextUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto grid w-full max-w-[1040px] grid-cols-1 gap-8 px-4 py-8 sm:py-14 sm:px-6 lg:grid-cols-12 lg:px-8">
      <div className="order-2 flex flex-col justify-center lg:order-1 lg:col-span-6">
        <h1 className="text-[28px] font-extrabold leading-tight tracking-[-0.03em] text-[#111216] sm:text-[40px]">
          Welcome back
        </h1>
        <p className="mt-3 text-[15px] leading-relaxed text-[#4B4F5C]">
          Your saved lists, messages and credits are in your account.
        </p>

        <ul className="mt-6 space-y-2.5 text-[14px] text-[#272A34]">
          {[
            "Open and download your saved lists",
            "See how many credits you have left",
            "Send messages and mark who you contacted",
          ].map((line) => (
            <li key={line} className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>{line}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="lg:col-span-6">
        <form
          onSubmit={handleSubmit}
          className="paper-card rounded-3xl p-6 sm:p-8"
        >
          <h2 className="text-[22px] font-bold text-[#111216]">Log in to your account</h2>
          <p className="mt-1 text-[14px] text-[#4B4F5C]">
            New to Toolyconvert Leads?{" "}
            <Link
              href={`/register?next=${encodeURIComponent(nextUrl)}`}
              className="font-semibold text-emerald-700 hover:underline"
            >
              Create a free account (25 free credits)
            </Link>
          </p>

          {error ? (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[14px] font-medium text-rose-700">
              {error}
            </div>
          ) : null}

          <GoogleButton next={nextUrl} />

          <div className="mt-6 space-y-4">
            <div>
              <label className="block text-[13px] font-semibold text-[#111216]">
                Email
              </label>
              <div className="relative mt-1.5">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5F6472]" />
                <input
                  type="email"
                autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  className="w-full rounded-xl border border-[#E4E1D8] bg-[#FAF9F5] py-2.5 pl-10 pr-3.5 text-[14px] text-[#111216] outline-none focus:border-emerald-600 focus:bg-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-[13px] font-semibold text-[#111216]">
                Password
              </label>
              <div className="relative mt-1.5">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5F6472]" />
                <input
                  type="password"
                autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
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
            {busy ? "Signing in..." : "Log in"}
                      </button>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[14px]">
            {emailCodes ? (
              <Link
                href={`/login/code?next=${encodeURIComponent(nextUrl)}`}
                className="font-semibold text-emerald-700 hover:underline"
              >
                Email me a sign-in code instead
              </Link>
            ) : (
              <span />
            )}
            <Link href="/forgot-password" className="font-semibold text-[#4B4F5C] hover:text-[#111216] hover:underline">
              Forgot password?
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F5]">
      <TopBar activeTab="info" />
      <main className="flex-1">
        <Suspense fallback={<div className="py-20 text-center text-sm text-[#4B4F5C]">Loading...</div>}>
          <LoginForm />
        </Suspense>
      </main>
    </div>
  );
}

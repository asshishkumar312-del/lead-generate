"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { ArrowRight, CheckCircle2, Lock, Mail, Sparkles } from "lucide-react";
import { TopBar } from "@/components/TopBar";
import { fetchAuthOptions, loginUser } from "@/lib/api";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = searchParams.get("next") || "/workspace";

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
    <div className="mx-auto grid w-full max-w-[1040px] grid-cols-1 gap-8 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:px-8">
      <div className="flex flex-col justify-center lg:col-span-6">
        <div className="inline-flex w-fit items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 font-mono text-[10.5px] font-semibold uppercase tracking-wider text-emerald-800">
          <Sparkles className="h-3.5 w-3.5" />
          Welcome Back to Toolyconvert Leads
        </div>
        <h1 className="mt-4 text-[34px] font-extrabold leading-tight tracking-[-0.03em] text-[#111216] sm:text-[42px]">
          Sign in to access your{" "}
          <span className="font-serif italic font-normal text-emerald-700">
            lead lists &amp; credits
          </span>
          .
        </h1>
        <p className="mt-3 text-[15px] leading-relaxed text-[#4B4F5C]">
          Pick up right where you left off — run searches, export Excel sheets, and manage your WhatsApp &amp; Email follow-ups.
        </p>

        <ul className="mt-6 space-y-2.5 text-[13.5px] text-[#272A34]">
          {[
            "Instant access to all saved campaigns and Kanban boards",
            "Live credit counter synced to your account plan",
            "1-click WhatsApp, Email & 3-day follow-up sequences",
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
          <p className="mt-1 text-[13px] text-[#4B4F5C]">
            New to Toolyconvert Leads?{" "}
            <Link
              href={`/register?next=${encodeURIComponent(nextUrl)}`}
              className="font-semibold text-emerald-700 hover:underline"
            >
              Create a free account (25 trial credits)
            </Link>
          </p>

          {error ? (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[13px] font-medium text-rose-700">
              {error}
            </div>
          ) : null}

          <div className="mt-6 space-y-4">
            <div>
              <label className="block text-[12px] font-semibold text-[#111216]">
                Work or Business Email
              </label>
              <div className="relative mt-1.5">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7C8190]" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  className="w-full rounded-xl border border-[#E4E1D8] bg-[#FAF9F5] py-2.5 pl-10 pr-3.5 text-[14px] text-[#111216] outline-none focus:border-emerald-600 focus:bg-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-[#111216]">
                Password
              </label>
              <div className="relative mt-1.5">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7C8190]" />
                <input
                  type="password"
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
            className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-[14px] font-bold text-white shadow-sm transition-colors hover:bg-emerald-700 disabled:opacity-60"
          >
            {busy ? "Signing in..." : "Log In to Lead Studio"}
            <ArrowRight className="h-4 w-4" />
          </button>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[13px]">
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
    <div className="min-h-screen flex flex-col bg-[#FAF9F5] light-grid">
      <TopBar activeTab="home" />
      <main className="flex-1">
        <Suspense fallback={<div className="py-20 text-center text-sm text-[#4B4F5C]">Loading...</div>}>
          <LoginForm />
        </Suspense>
      </main>
    </div>
  );
}

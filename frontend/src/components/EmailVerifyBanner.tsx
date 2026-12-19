"use client";

import { useEffect, useState } from "react";
import { MailCheck } from "lucide-react";
import { GoogleButton } from "@/components/GoogleButton";
import { fetchAuthOptions, fetchCurrentUser, requestEmailCode, verifyEmail } from "@/lib/api";
import type { UserAccount } from "@/lib/types";

/** Asks signed-in users with an unconfirmed email for the 6-digit code. */
export function EmailVerifyBanner() {
  const [user, setUser] = useState<UserAccount | null>(null);
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [codes, setCodes] = useState(false);

  useEffect(() => {
    fetchAuthOptions().then((o) => {
      if (!o.email_codes && !o.google_client_id) return; // no way to confirm right now
      setCodes(o.email_codes);
      fetchCurrentUser()
        .then(setUser)
        .catch(() => setUser(null));
    });
  }, []);

  if (!user || user.email_verified !== false) return null;

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setErr(null);
    try {
      await fn();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  if (!codes) {
    return (
      <div className="mx-auto mt-4 w-full max-w-[1120px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3">
          <MailCheck className="h-5 w-5 shrink-0 text-amber-700" />
          <p className="min-w-[220px] flex-1 text-[14px] text-[#111216]">
            <b>Confirm your email</b> to use your free credits. Choose the Google account for {user.email}.
          </p>
          <GoogleButton next="/workspace" confirm={user.email} />
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto mt-4 w-full max-w-[1120px] px-4 sm:px-6 lg:px-8">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          run(async () => {
            const fresh = await verifyEmail(code);
            setUser(fresh);
          });
        }}
        className="flex flex-wrap items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3"
      >
        <MailCheck className="h-5 w-5 shrink-0 text-amber-700" />
        <div className="min-w-[220px] flex-1 text-[14px] text-[#111216]">
          <b>Confirm your email</b> to use your free credits. Enter the 6-digit code we sent to {user.email}.
          {msg ? <span className="block text-emerald-700">{msg}</span> : null}
          {err ? <span className="block text-rose-700">{err}</span> : null}
        </div>
        <input
          aria-label="6-digit code"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
          placeholder="123456"
          className="w-28 rounded-lg border border-amber-200 bg-white px-3 py-1.5 text-[14px] "
        />
        <button
          disabled={busy || code.length !== 6}
          className="rounded-lg bg-emerald-700 px-3 py-1.5 text-[14px] font-semibold text-white disabled:opacity-40"
        >
          Confirm
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => run(async () => setMsg(await requestEmailCode("verify")))}
          className="text-[14px] font-semibold text-amber-800 hover:underline disabled:opacity-40"
        >
          Send a new code
        </button>
      </form>
    </div>
  );
}

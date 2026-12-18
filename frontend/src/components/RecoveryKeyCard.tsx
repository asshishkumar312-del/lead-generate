"use client";

import { useState } from "react";
import { KeyRound, Lock } from "lucide-react";
import { RecoveryKeyPanel } from "@/components/RecoveryKeyPanel";
import { regenerateRecoveryKey } from "@/lib/api";
import type { UserAccount } from "@/lib/types";

/** Account page: make a new recovery key (needs the current password). */
export function RecoveryKeyCard({ user, onUser }: { user: UserAccount; onUser: (u: UserAccount) => void }) {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [key, setKey] = useState<string | null>(null);

  if (key) {
    return (
      <RecoveryKeyPanel
        recoveryKey={key}
        email={user.email}
        title="Your new recovery key"
        continueLabel="Done"
        onDone={() => {
          setKey(null);
          setOpen(false);
        }}
      />
    );
  }

  return (
    <div className={`paper-card rounded-2xl p-6 ${user.has_recovery_key ? "" : "ring-2 ring-amber-300"}`}>
      <span className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#7C8190]">
        <KeyRound className="h-4 w-4 text-emerald-600" />
        Password recovery
      </span>
      <p className="mt-2 text-[13.5px] text-[#4B4F5C]">
        {user.has_recovery_key
          ? "You have a recovery key. If you forget your password, use it on the Forgot password page. Lost it? Make a new one here; the old key stops working."
          : "You do not have a recovery key yet. Make one now, so you can reset your password if you forget it."}
      </p>
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="mt-3 rounded-xl border border-[#E4E1D8] bg-white px-3.5 py-2 text-[13px] font-semibold text-[#111216] hover:border-emerald-400"
        >
          {user.has_recovery_key ? "Make a new recovery key" : "Create my recovery key"}
        </button>
      ) : (
        <form
          className="mt-3 flex flex-wrap items-center gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError(null);
            try {
              const res = await regenerateRecoveryKey(password);
              setPassword("");
              onUser(res.user);
              setKey(res.recovery_key);
            } catch (err) {
              setError(err instanceof Error ? err.message : "Could not make a new key.");
            } finally {
              setBusy(false);
            }
          }}
        >
          <div className="relative min-w-[220px] flex-1">
            <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7C8190]" />
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Your current password"
              className="w-full rounded-xl border border-[#E4E1D8] bg-[#FAF9F5] py-2 pl-9 pr-3 text-[13.5px] outline-none focus:border-emerald-600"
            />
          </div>
          <button
            disabled={busy}
            className="rounded-xl bg-emerald-600 px-4 py-2 text-[13px] font-semibold text-white disabled:opacity-50"
          >
            {busy ? "Please wait..." : "Show new key"}
          </button>
          {error ? <p className="w-full text-[13px] text-rose-700">{error}</p> : null}
        </form>
      )}
    </div>
  );
}

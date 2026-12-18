"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Download, KeyRound } from "lucide-react";

/** Shows a recovery key once, and makes the user confirm they saved it. */
export function RecoveryKeyPanel({
  recoveryKey,
  email,
  title = "Save your recovery key",
  continueLabel = "Continue",
  onDone,
}: {
  recoveryKey: string;
  email: string;
  title?: string;
  continueLabel?: string;
  onDone: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    // The form it replaces may have been scrolled; the key must be seen.
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  function download() {
    const text = [
      "Toolyconvert Leads recovery key",
      "",
      `Account: ${email}`,
      `Recovery key: ${recoveryKey}`,
      "",
      "If you forget your password, open the log in page, choose \"Forgot password?\",",
      "and enter this key with your email to choose a new password.",
      "Keep it private: anyone with this key and your email can reset your password.",
    ].join("\r\n");
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "toolyconvert-leads-recovery-key.txt";
    a.click();
    URL.revokeObjectURL(url);
    setSaved(true);
  }

  return (
    <div className="paper-card rounded-3xl p-6 sm:p-8">
      <div className="flex items-center gap-2 text-emerald-700">
        <KeyRound className="h-5 w-5" />
        <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em]">Only shown once</span>
      </div>
      <h2 className="mt-2 text-[22px] font-bold text-[#111216]">{title}</h2>
      <p className="mt-1 text-[13.5px] text-[#4B4F5C]">
        If you ever forget your password, this key lets you choose a new one. We cannot show it again, so save it
        somewhere safe, such as a password manager or the downloaded file.
      </p>

      <div className="mt-5 rounded-2xl border border-[#E4E1D8] bg-[#FAF9F5] px-4 py-4 text-center font-mono text-[19px] font-bold tracking-[0.08em] text-[#111216] select-all">
        {recoveryKey}
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(recoveryKey);
              setCopied(true);
              setSaved(true);
            } catch {
              setCopied(false);
            }
          }}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E1D8] bg-white px-3.5 py-2 text-[13px] font-semibold text-[#111216] hover:border-emerald-400"
        >
          {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
          {copied ? "Copied" : "Copy"}
        </button>
        <button
          type="button"
          onClick={download}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E1D8] bg-white px-3.5 py-2 text-[13px] font-semibold text-[#111216] hover:border-emerald-400"
        >
          <Download className="h-4 w-4" />
          Download .txt
        </button>
      </div>

      <label className="mt-5 flex items-start gap-2.5 text-[13.5px] text-[#111216]">
        <input
          type="checkbox"
          checked={saved}
          onChange={(e) => setSaved(e.target.checked)}
          className="mt-0.5 h-4 w-4 accent-emerald-600"
        />
        I have saved my recovery key
      </label>

      <button
        type="button"
        disabled={!saved}
        onClick={onDone}
        className="mt-5 w-full rounded-xl bg-emerald-600 py-3 text-[14px] font-bold text-white hover:bg-emerald-700 disabled:opacity-40"
      >
        {continueLabel}
      </button>
    </div>
  );
}

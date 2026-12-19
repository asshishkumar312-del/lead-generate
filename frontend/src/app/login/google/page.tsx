"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { TopBar } from "@/components/TopBar";
import { finishGoogle } from "@/lib/google";

/** Google sends people back here with a one-time code. */
export default function GoogleReturnPage() {
  const router = useRouter();
  const started = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [passwordRemovedNext, setPasswordRemovedNext] = useState<string | null>(null);

  useEffect(() => {
    if (started.current) return; // the code works only once
    started.current = true;
    const search = window.location.search;
    window.history.replaceState(null, "", "/login/google"); // keep the code out of the history
    finishGoogle(search)
      .then(({ next, passwordRemoved }) => (passwordRemoved ? setPasswordRemovedNext(next) : router.replace(next)))
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Google sign-in did not work."));
  }, [router]);

  return (
    <div className="flex min-h-screen flex-col">
      <TopBar />
      <main className="mx-auto w-full max-w-[520px] px-4 py-12" aria-live="polite">
        <div className="paper-card rounded-3xl p-6 sm:p-8">
          {error ? (
            <>
              <h1 className="text-[22px] font-bold text-[#111216]">You are not signed in yet</h1>
              <p className="mt-2 text-[15px] leading-relaxed text-[#4B4F5C]">{error}</p>
              <Link
                href="/login"
                className="mt-6 inline-flex min-h-11 items-center rounded-xl bg-emerald-700 px-5 text-[14px] font-bold text-white hover:bg-emerald-800"
              >
                Back to log in
              </Link>
            </>
          ) : passwordRemovedNext ? (
            <>
              <h1 className="text-[22px] font-bold text-[#111216]">You are signed in</h1>
              <p className="mt-2 text-[15px] leading-relaxed text-[#4B4F5C]">
                This account had a password, but its email was never confirmed. To keep you safe, we removed that password and
                signed out other devices. Use Continue with Google from now on.
              </p>
              <button
                type="button"
                onClick={() => router.replace(passwordRemovedNext)}
                className="mt-6 inline-flex min-h-11 items-center rounded-xl bg-emerald-700 px-5 text-[14px] font-bold text-white hover:bg-emerald-800"
              >
                Find leads
              </button>
            </>
          ) : (
            <h1 className="text-[18px] font-bold text-[#111216]">Signing you in with Google...</h1>
          )}
        </div>
      </main>
    </div>
  );
}

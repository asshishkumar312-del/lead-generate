"use client";

import { useEffect } from "react";
import { InfoPage } from "@/components/InfoPage";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <InfoPage title="This page could not load" intro="Your lists and credits are safe. Try again, or come back in a few minutes.">
      <button
        type="button"
        onClick={() => retry()}
        className="min-h-12 rounded-xl bg-emerald-700 px-6 text-[16px] font-bold text-white hover:bg-emerald-800"
      >
        Try again
      </button>
    </InfoPage>
  );
}

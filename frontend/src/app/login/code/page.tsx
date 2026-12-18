import type { Metadata } from "next";
import { Suspense } from "react";
import { EmailCodeFlow } from "@/components/EmailCodeFlow";
import { TopBar } from "@/components/TopBar";

export const metadata: Metadata = { title: "Sign in with an email code", robots: { index: false, follow: false } };

export default function Page() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F5] light-grid">
      <TopBar activeTab="home" />
      <main className="flex-1">
        <Suspense fallback={<div className="py-20 text-center text-sm text-[#4B4F5C]">Loading...</div>}>
          <EmailCodeFlow mode="login" />
        </Suspense>
      </main>
    </div>
  );
}

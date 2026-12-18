import type { Metadata } from "next";
import { Suspense } from "react";
import { ForgotPasswordFlow } from "@/components/ForgotPasswordFlow";
import { TopBar } from "@/components/TopBar";

export const metadata: Metadata = { title: "Reset your password", robots: { index: false, follow: false } };

export default function Page() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F5] light-grid">
      <TopBar activeTab="home" />
      <main className="flex-1">
        <Suspense fallback={<div className="py-20 text-center text-sm text-[#4B4F5C]">Loading...</div>}>
          <ForgotPasswordFlow />
        </Suspense>
      </main>
    </div>
  );
}

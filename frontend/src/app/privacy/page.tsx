import type { Metadata } from "next";
import { TopBar } from "@/components/TopBar";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "How Toolyconvert Leads collects, uses and protects your account data and the public business data it finds.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F5] light-grid">
      <TopBar activeTab="home" />
      <main className="mx-auto w-full max-w-[820px] flex-1 px-4 py-12 sm:px-6">
        <div className="paper-card rounded-2xl p-8">
          <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
            Legal
          </span>
          <h1 className="mt-2 text-[28px] font-extrabold text-[#111216]">
            Privacy Policy
          </h1>
          <div className="mt-5 space-y-4 text-[14px] leading-relaxed text-[#4B4F5C]">
            <p>
              Toolyconvert Leads collects only publicly available business directory information and publicly published business website contact details (such as business phone numbers, generic business emails, and public addresses).
            </p>
            <p>
              Campaign briefs, notes, and generated lead sheets remain private to your workspace and are never resold or shared across other customer accounts.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}

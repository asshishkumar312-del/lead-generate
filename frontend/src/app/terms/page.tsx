import type { Metadata } from "next";
import Link from "next/link";
import { TopBar } from "@/components/TopBar";

export const metadata: Metadata = {
  title: "Terms of service",
  description: "The terms for using Toolyconvert Leads, including fair use of public business data and credit packs.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F5] light-grid">
      <TopBar activeTab="home" />
      <main className="mx-auto w-full max-w-[820px] flex-1 px-4 py-12 sm:px-6">
        <div className="paper-card rounded-2xl p-8">
          <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
            Legal
          </span>
          <h1 className="mt-2 text-[28px] font-extrabold text-[#111216]">
            Terms of Service
          </h1>
          <div className="mt-5 space-y-4 text-[14px] leading-relaxed text-[#4B4F5C]">
            <p>
              Toolyconvert Leads provides public-source business discovery, contact enrichment, spreadsheet export, and outreach drafting tools for legitimate B2B prospecting.
            </p>
            <p>
              Subscribers are responsible for ensuring outbound email and messaging campaigns comply with applicable local regulations (including CAN-SPAM, GDPR, and opt-out requests).
            </p>
            <p>
              Paid access is sold as one-time credit packs. One credit reveals one business in full. Credits do not
              expire and are not a subscription; nothing renews or is charged again. See the{" "}
              <Link href="/refunds" className="font-semibold text-emerald-700 hover:underline">refund policy</Link>.
            </p>
            <p>
              Business data comes from public sources (OpenStreetMap and businesses&apos; own websites). It can be
              incomplete or out of date, and we do not guarantee that a phone number or email still works.
            </p>
            <p>
              Toolyconvert Leads is a product of Toolyconvert. Questions:{" "}
              <a href="mailto:support@toolyconvert.com" className="font-semibold text-emerald-700 hover:underline">support@toolyconvert.com</a>.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}

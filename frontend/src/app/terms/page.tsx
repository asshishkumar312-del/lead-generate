import { TopBar } from "@/components/TopBar";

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
              Vantage provides public-source business discovery, contact enrichment, spreadsheet export, and outreach drafting tools for legitimate B2B prospecting.
            </p>
            <p>
              Subscribers are responsible for ensuring outbound email and messaging campaigns comply with applicable local regulations (including CAN-SPAM, GDPR, and opt-out requests).
            </p>
            <p>
              Monthly lead quotas reset on each billing cycle. Unused credits do not roll over across billing periods unless specified in an enterprise agreement.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}

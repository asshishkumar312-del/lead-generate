import type { Metadata } from "next";
import Link from "next/link";
import { TopBar } from "@/components/TopBar";

export const metadata: Metadata = {
  title: "Refund policy",
  description: "How refunds work for Toolyconvert Leads credit packs.",
  alternates: { canonical: "/refunds" },
};

const UPDATED = "18 December 2026";

// DRAFT, mirrors Toolyconvert Studio's policy. The owner must approve before launch.
export default function RefundsPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F5] light-grid">
      <TopBar activeTab="home" />
      <main className="mx-auto w-full max-w-[820px] flex-1 px-4 py-12 sm:px-6">
        <div className="paper-card rounded-2xl p-8">
          <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-emerald-700">Legal</span>
          <h1 className="mt-2 text-[28px] font-extrabold text-[#111216]">Refund policy</h1>
          <p className="mt-1 text-[12.5px] text-[#7C8190]">Last updated {UPDATED}</p>
          <div className="mt-5 space-y-4 text-[14px] leading-relaxed text-[#4B4F5C]">
            <p>
              This policy covers credit packs for Toolyconvert Leads, sold by Toolyconvert. Prices are on the{" "}
              <Link href="/pricing" className="font-semibold text-emerald-700 hover:underline">pricing page</Link> in
              Indian rupees or US dollars and are final; no tax is added. Packs are one-time payments, so there is
              nothing to cancel and nothing renews.
            </p>
            <h2 className="pt-2 text-[17px] font-bold text-[#111216]">Refunds</h2>
            <ul className="list-disc space-y-2 pl-5">
              <li>
                <strong>Unused pack:</strong> if you have not used any credits from a pack, ask within 7 days of buying
                it and you get a full refund.
              </li>
              <li>Packs you have started using are not refunded. The credits you have left stay on your account and never expire.</li>
              <li>If you were charged by mistake (for example twice for the same pack), write to us and we refund the extra payment.</li>
              <li>
                Refunds go back to the card, UPI account or bank account you paid with, through Razorpay, usually within
                5 to 7 working days after we approve them.
              </li>
            </ul>
            <h2 className="pt-2 text-[17px] font-bold text-[#111216]">Failed payments</h2>
            <p>
              If money left your account but no credits arrived, they are normally added automatically within a few
              minutes. If not, write to us with the Razorpay payment id from your bank or email receipt.
            </p>
            <p>
              Contact:{" "}
              <a href="mailto:support@toolyconvert.com" className="font-semibold text-emerald-700 hover:underline">
                support@toolyconvert.com
              </a>
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { CONTACT_EMAIL } from "@/components/Brand";
import { InfoPage } from "@/components/InfoPage";

export const metadata: Metadata = {
  title: "Refund policy",
  description: "When Toolyconvert Leads refunds a credit pack, how long it takes, and what to do if a payment fails.",
  alternates: { canonical: "/refunds" },
};

export default function RefundsPage() {
  return (
    <InfoPage title="Refund policy" intro="Last updated 18 December 2026.">
      <p>
        This policy covers credit packs for Toolyconvert Leads, sold by Toolyconvert. Prices are on the{" "}
        <Link href="/pricing">pricing page</Link> in
        Indian rupees or US dollars and are final; no tax is added. Packs are one-time payments, so there is
        nothing to cancel and nothing renews.
      </p>
      <h2>Refunds</h2>
      <ul>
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
      <h2>Failed payments</h2>
      <p>
        If money left your account but no credits arrived, they are normally added automatically within a few
        minutes. If not, write to us with the Razorpay payment id from your bank or email receipt.
      </p>
      <p>
        Contact:{" "}
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
      </p>
    </InfoPage>
  );
}

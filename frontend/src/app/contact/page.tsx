import type { Metadata } from "next";
import Link from "next/link";
import { CONTACT_EMAIL } from "@/components/Brand";
import { InfoPage } from "@/components/InfoPage";

export const metadata: Metadata = {
  title: "Contact",
  description: "How to reach Toolyconvert Leads about payments, your account, or data about your business.",
  alternates: { canonical: "/contact" },
};

export default function ContactPage() {
  return (
    <InfoPage
      title="Contact us"
      intro={
        <>
          Write to <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>. Use the email address of your account, so we can find it.
        </>
      }
    >
      <h2>About a payment</h2>
      <p>
        Include the Razorpay payment ID from your receipt and the date. If money left your account but no credits arrived,
        they are normally added within a few minutes. See the <Link href="/refunds">refund policy</Link>.
      </p>
      <h2>About your account</h2>
      <p>
        If you forgot your password, use your recovery key on the{" "}
        <Link href="/forgot-password">forgot password page</Link>. If you lost the key too, write to us from the email
        address of the account. Never send us your password or recovery key.
      </p>
      <h2>About a search</h2>
      <p>Tell us the business type, the city and what you expected to see. The link of the list helps too.</p>
      <h2>Your business is listed</h2>
      <p>
        Read <Link href="/remove-business">how to correct or remove it</Link>.
      </p>
    </InfoPage>
  );
}

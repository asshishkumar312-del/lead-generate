import type { Metadata } from "next";
import Link from "next/link";
import { CONTACT_EMAIL } from "@/components/Brand";
import { InfoPage } from "@/components/InfoPage";

export const metadata: Metadata = {
  title: "Terms of service",
  description: "The terms for using Toolyconvert Leads, including fair use of public business data and credit packs.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <InfoPage title="Terms of service" intro="Toolyconvert Leads is a product of Toolyconvert. By using it you agree to these terms.">
      <h2>What it is for</h2>
      <p>
        You can find businesses from public sources, download their public contact details and prepare messages to them. It is
        for genuine contact between businesses.
      </p>
      <h2>Your responsibility</h2>
      <p>
        You decide who to contact and you send the messages. Follow the rules that apply to you and to the people you write to,
        such as CAN-SPAM and GDPR. Say who you are, and stop when someone asks you to. Do not use the service for mass
        unwanted messages, fraud or harassment. We can close accounts that do.
      </p>
      <h2>Credits</h2>
      <p>
        Paid access is sold as one-time credit packs. One credit shows one business in full. Credits do not expire, and
        nothing renews or is charged again. See the <Link href="/refunds">refund policy</Link>.
      </p>
      <h2>Accuracy</h2>
      <p>
        Business details come from OpenStreetMap, Overture Maps and business websites. They can be incomplete or out of date, and we do
        not guarantee that a phone number or email still works.
      </p>
      <h2>Map data</h2>
      <p>
        Map data is © <a href="https://www.openstreetmap.org/copyright" rel="noopener">OpenStreetMap contributors</a> and is
        available under the Open Database License. Other listings come from the{" "}
        <a href="https://overturemaps.org" rel="noopener">Overture Maps Foundation</a> (CDLA Permissive 2.0 and Apache 2.0).
      </p>
      <h2>Questions</h2>
      <p>Write to <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.</p>
    </InfoPage>
  );
}

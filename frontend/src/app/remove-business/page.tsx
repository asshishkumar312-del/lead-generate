import type { Metadata } from "next";
import { CONTACT_EMAIL } from "@/components/Brand";
import { InfoPage } from "@/components/InfoPage";

export const metadata: Metadata = {
  title: "Correct or remove your business",
  description: "How to correct or remove the public details of your business that Toolyconvert Leads shows.",
  alternates: { canonical: "/remove-business" },
};

export default function RemoveBusinessPage() {
  return (
    <InfoPage
      title="Correct or remove your business"
      intro="We show contact details that businesses have already made public. If yours are wrong, or you do not want them here, this is what to do."
    >
      <h2>Where the details come from</h2>
      <p>
        Each search reads two free public sources, OpenStreetMap and Overture Maps, and then the public pages of the business
        website. We do not buy contact lists.
      </p>
      <h2>Ask us to remove them</h2>
      <p>Write to <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> and include:</p>
      <ul>
        <li>the name, city and website of the business</li>
        <li>the phone number or email to correct or remove</li>
        <li>your role there. Write from an address of the business if you can.</li>
      </ul>
      <p>We delete the details from the lists stored on our servers and leave the business out of new searches. Files that customers already downloaded are outside our control.</p>
      <h2>Stop it at the source</h2>
      <p>
        Other services use the same public sources, so change the details there too. Anyone can edit the map at{" "}
        <a href="https://www.openstreetmap.org" rel="noopener">openstreetmap.org</a>: find your business, choose Edit, and
        correct or delete its phone and email. Overture Maps takes many details from public Facebook pages, so check
        yours as well.
      </p>
      <h2>Unwanted messages</h2>
      <p>
        Messages are sent by our customers from their own WhatsApp or email, not by us. Ask the sender to stop. If they do
        not, forward the message to us.
      </p>
    </InfoPage>
  );
}

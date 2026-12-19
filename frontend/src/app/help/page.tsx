import type { Metadata } from "next";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { getSampleExportUrl } from "@/lib/api";
import { FAQS } from "@/lib/faqs";
import { CONTACT_EMAIL } from "@/components/Brand";
import { InfoPage } from "@/components/InfoPage";

export const metadata: Metadata = {
  title: "Help",
  description: "How to find business leads, download them as Excel or CSV, send messages, use credits and set up Lead Watch.",
  alternates: { canonical: "/help" },
};

export default function HelpPage() {
  return (
    <InfoPage title="Help" intro="Find customers, download them and write to them.">
      <h2>Find your first customers</h2>
      <ol>
        <li>
          Open <Link href="/workspace">Find leads</Link>. Choose a business type, or type your own.
        </li>
        <li>
          Start typing the city and pick it from the list, or press Use my location. If you allow it, your own city is filled in for you. A green tick shows that we found it.
        </li>
        <li>Say what you offer, so the messages fit. Then press the green button.</li>
      </ol>
      <p>Your list opens when it is ready, usually within a minute. Busy map servers can make it slower.</p>

      <h2>Search better</h2>
      <ul>
        <li>Log in and press Add another city to search up to 5 cities at once. Each city gets its own list.</li>
        <li>Choose Have an email, Are on WhatsApp, Have no website or Are not a chain to get only those businesses.</li>
        <li>Under More options you can pick one area of the city, or leave out names with certain words.</li>
        <li>Your last searches are at the top of the page, on this device only.</li>
      </ul>

      <h2>If you get few results</h2>
      <ul>
        <li>Search a wider area. Open More options and choose 10 or 20 km.</li>
        <li>Use a common word, for example “pharmacy” instead of “24 hour medical store”.</li>
        <li>Turn off the filters, and “Businesses with a phone or email” under More options, to see every business found.</li>
        <li>Try a larger city nearby. The public map knows more businesses there.</li>
      </ul>

      <h2>Open the downloads</h2>
      <p>
        CSV opens in Excel, Google Sheets and most CRMs. The Excel file has three sheets: Leads, Messages and Summary. See the{" "}
        <a href={getSampleExportUrl("xlsx")} download>sample Excel file</a> or the{" "}
        <a href={getSampleExportUrl("csv")} download>sample CSV</a>.
      </p>

      <h2>Common questions</h2>
      <div className="mt-4 divide-y divide-[#E4E1D8] border-y border-[#E4E1D8]">
        {FAQS.map((f) => (
          <details key={f.q} className="group">
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 text-[16px] font-semibold text-[#111216] [&::-webkit-details-marker]:hidden">
              {f.q}
              <ChevronDown className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180" />
            </summary>
            <p className="pb-5 text-[15.5px] leading-relaxed text-[#4B4F5C]">{f.a}</p>
          </details>
        ))}
      </div>

      <h2>Still stuck?</h2>
      <p>
        Write to <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> or see the <Link href="/contact">contact page</Link>.
      </p>
    </InfoPage>
  );
}

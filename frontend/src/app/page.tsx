import { TopBar } from "@/components/TopBar";
import { MarketingLanding } from "@/components/MarketingLanding";
import { HOME_FAQS } from "@/lib/faqs";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": "https://www.toolyconvert.com/#organization",
      name: "Toolyconvert",
      url: "https://www.toolyconvert.com",
    },
    {
      "@type": "SoftwareApplication",
      name: SITE_NAME,
      url: SITE_URL,
      description: SITE_DESCRIPTION,
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      publisher: { "@id": "https://www.toolyconvert.com/#organization" },
      offers: [
        { "@type": "Offer", name: "Free account", price: "0", priceCurrency: "USD" },
        { "@type": "Offer", name: "Starter: 200 lead credits", price: "5", priceCurrency: "USD" },
        { "@type": "Offer", name: "Growth: 600 lead credits", price: "12", priceCurrency: "USD" },
        { "@type": "Offer", name: "Agency: 1,500 lead credits", price: "25", priceCurrency: "USD" },
      ],
    },
    {
      "@type": "FAQPage",
      mainEntity: HOME_FAQS.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: f.a },
      })),
    },
  ],
};

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F5]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      <TopBar activeTab="home" />
      <main className="flex-1">
        <MarketingLanding />
      </main>
    </div>
  );
}

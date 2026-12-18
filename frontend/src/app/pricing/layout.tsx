import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Pricing: lead credit packs from $5",
  description:
    "Pay once for lead credits: 200 for $5, 600 for $12, 1,500 for $25. No subscription. One credit shows one local business with its public phone, email and website. 25 free credits to start.",
  alternates: { canonical: "/pricing" },
  openGraph: { url: "/pricing", title: "Toolyconvert Leads pricing: credit packs from $5" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

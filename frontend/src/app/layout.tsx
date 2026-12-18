import type { Metadata } from "next";
import {
  Instrument_Serif,
  Inter,
  JetBrains_Mono,
  Plus_Jakarta_Sans,
} from "next/font/google";
import "./globals.css";
import { SiteFooter } from "@/components/SiteFooter";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const jakartaSans = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
});

const instrumentSerif = Instrument_Serif({
  variable: "--font-instrument",
  subsets: ["latin"],
  weight: ["400"],
  style: ["normal", "italic"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3160"),
  title: {
    default: "Toolyconvert Leads: find local business leads and contact them",
    template: "%s | Toolyconvert Leads",
  },
  description:
    "Find local businesses in any city from live public map data, get their public phone numbers and emails, export to Excel, and send ready-made WhatsApp or email messages. By Toolyconvert.",
  applicationName: "Toolyconvert Leads",
  publisher: "Toolyconvert",
  keywords: [
    "local business leads",
    "lead generation tool",
    "business email finder",
    "WhatsApp leads",
    "B2B leads by city",
    "lead scraper",
  ],
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: "Toolyconvert Leads",
    title: "Toolyconvert Leads: find local business leads and contact them",
    description:
      "Search any city for local businesses, get their public phones and emails, and send ready-made WhatsApp or email messages. 25 free credits.",
    url: "/",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: "Toolyconvert Leads: find local business leads and contact them",
    description: "Search any city for local businesses and contact them in one click. 25 free credits.",
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${jakartaSans.variable} ${instrumentSerif.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-[#FAF9F5] text-[#111216] font-sans selection:bg-emerald-500/20 selection:text-emerald-950">
        {children}
        <SiteFooter />
      </body>
    </html>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { ProductShot } from "@/components/ProductShot";
import { TopBar } from "@/components/TopBar";
import { PRODUCT_TOUR } from "@/lib/productTour";

export const metadata: Metadata = {
  title: "Features",
  description:
    "Find local businesses, see what each one is missing, write to them, send a proposal and keep your follow-ups in one place.",
  alternates: { canonical: "/features" },
};

const MORE: { title: string; items: string[] }[] = [
  {
    title: "Finding businesses",
    items: [
      "12 business types, or type your own",
      "Any city in the world, up to 5 cities at once",
      "Only those with an email, with WhatsApp, or with no website",
      "Leave out chains, names you don't want, and businesses you already have",
      "Lead Watch checks again every day, every 3 days or every week",
    ],
  },
  {
    title: "Contact details",
    items: [
      "Phone numbers with the right country code",
      "Mobile numbers open in WhatsApp",
      "The email domain is checked, with the date",
      "Instagram, Facebook and LinkedIn when they are public",
      "The owner's name when their website shows it",
    ],
  },
  {
    title: "Writing to them",
    items: [
      "A first message and two follow-ups for each business",
      "For WhatsApp and email, in 3 tones",
      "Only says what we found. You can change every word",
      "Opens in your own app, so nothing is sent without you",
    ],
  },
  {
    title: "Keeping track",
    items: [
      "7 stages, from new to won",
      "Notes and a follow-up date for each business",
      "Table, board and map",
      "CSV and Excel downloads that also open in Google Sheets",
    ],
  },
];

const NOT_YET = [
  "We do not send messages for you or run campaigns.",
  "We do not have star ratings or reviews. Our map data does not include them.",
  "We do not call numbers or open mailboxes, so a contact can still be out of date.",
];

export default function FeaturesPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <TopBar activeTab="features" />
      <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 pb-16 pt-8 sm:px-6 sm:pt-14 lg:px-8">
        <h1 className="max-w-3xl text-balance text-[32px] font-extrabold leading-[1.1] tracking-[-0.03em] text-[#111216] sm:text-[48px]">
          From finding a business to winning it
        </h1>
        <p className="mt-4 max-w-2xl text-[17px] leading-relaxed text-[#4B4F5C]">
          Find businesses, see what each one is missing, write to them, send a proposal and follow up, all in one place.
        </p>
        <Link
          href="/workspace"
          className="mt-6 inline-flex min-h-12 items-center rounded-xl bg-emerald-700 px-6 text-[16px] font-bold text-white hover:bg-emerald-800"
        >
          Try a free search
        </Link>

        <div className="mt-12 space-y-14 sm:mt-16 sm:space-y-20">
          {PRODUCT_TOUR.map((s, i) => (
            <section key={s.id}>
              <h2 className="text-[25px] font-extrabold leading-tight tracking-[-0.02em] text-[#111216] sm:text-[34px]">{s.title}</h2>
              <p className="mb-5 mt-2 max-w-2xl text-[16px] leading-relaxed text-[#4B4F5C]">{s.text}</p>
              <ProductShot id={s.id} alt={s.alt} eager={i === 0} />
            </section>
          ))}
        </div>

        <h2 className="mt-16 text-[25px] font-extrabold tracking-[-0.02em] text-[#111216] sm:text-[34px]">Everything you get</h2>
        <div className="mt-6 grid gap-x-10 gap-y-8 border-t border-[#D5D1C5] pt-6 sm:grid-cols-2">
          {MORE.map((g) => (
            <section key={g.title}>
              <h3 className="text-[18px] font-bold text-[#111216]">{g.title}</h3>
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-[15.5px] leading-relaxed text-[#4B4F5C] marker:text-emerald-700">
                {g.items.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <h2 className="mt-14 text-[22px] font-bold text-[#111216]">What it does not do</h2>
        <ul className="mt-2 list-disc space-y-1.5 pl-5 text-[15.5px] leading-relaxed text-[#4B4F5C]">
          {NOT_YET.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
        <p className="mt-8 text-[16px] text-[#4B4F5C]">
          See the{" "}
          <Link href="/pricing" className="font-semibold text-emerald-800 underline underline-offset-2">
            prices
          </Link>{" "}
          or read the{" "}
          <Link href="/help" className="font-semibold text-emerald-800 underline underline-offset-2">
            help page
          </Link>
          .
        </p>
      </main>
    </div>
  );
}

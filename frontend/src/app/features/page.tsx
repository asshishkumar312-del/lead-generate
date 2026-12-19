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
      "More than 170 business types, or type your own",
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
      <main className="flex-1 overflow-x-clip">
        <div className="mx-auto max-w-[1320px] px-4 pb-14 pt-8 sm:px-6 sm:pb-20 sm:pt-14 lg:px-8">
          <h1 className="max-w-5xl text-balance text-[42px] font-extrabold leading-[1.02] tracking-[-0.045em] text-[#111216] sm:text-[64px] xl:text-[80px]">
            From finding a business to winning it
          </h1>
          <div className="mt-6 flex flex-col items-start gap-6 sm:flex-row sm:items-end sm:justify-between">
            <p className="max-w-xl text-[17px] leading-relaxed text-[#3C404B] sm:text-[19px]">
              Find businesses, see what each one is missing, write to them, send a proposal and follow up, all in one place.
            </p>
            <Link href="/workspace" className="inline-flex min-h-14 shrink-0 items-center rounded-2xl bg-emerald-700 px-7 text-[17px] font-bold text-white transition-colors hover:bg-emerald-800">
              Try a free search
            </Link>
          </div>
        </div>

        <div className="bg-[#EFEBDF]">
          <div className="mx-auto max-w-[1320px] space-y-16 px-4 py-14 sm:px-6 sm:py-20 lg:space-y-24 lg:px-8">
            {PRODUCT_TOUR.map((s, i) => (
              <section key={s.id} className={`grid items-center gap-7 lg:gap-14 ${i % 2 ? "lg:grid-cols-[2.1fr_1fr]" : "lg:grid-cols-[1fr_2.1fr]"}`}>
                <div className={i % 2 ? "lg:order-2" : ""}>
                  <h2 className="text-balance text-[30px] font-extrabold leading-[1.08] tracking-[-0.03em] text-[#111216] sm:text-[40px]">{s.title}</h2>
                  <p className="mt-3 max-w-xl text-[16.5px] leading-relaxed text-[#3C404B]">{s.text}</p>
                </div>
                <ProductShot id={s.id} alt={s.alt} eager={i === 0} flip={i % 2 === 1} />
              </section>
            ))}
            <p className="text-[14px] text-[#4B4F5C]">These are screens of the real app, filled with made-up businesses.</p>
          </div>
        </div>

        <div className="bg-[#06281E] text-white">
          <div className="mx-auto max-w-[1320px] px-4 py-14 sm:px-6 sm:py-24 lg:px-8">
            <h2 className="text-[34px] font-extrabold leading-[1.05] tracking-[-0.035em] sm:text-[52px]">Everything you get</h2>
            <div className="mt-10 grid gap-x-14 gap-y-10 sm:grid-cols-2">
              {MORE.map((g) => (
                <section key={g.title}>
                  <h3 className="text-[21px] font-bold text-[#FFCC5C]">{g.title}</h3>
                  <ul className="mt-3 divide-y divide-white/15 border-y border-white/15 text-[16px] leading-snug text-emerald-50">
                    {g.items.map((x) => (
                      <li key={x} className="py-3">
                        {x}
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          </div>
        </div>

        <div className="mx-auto max-w-[1320px] px-4 pb-16 sm:px-6 lg:px-8">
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
        </div>
      </main>
    </div>
  );
}

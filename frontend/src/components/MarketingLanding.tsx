"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, Plus } from "lucide-react";
import { getSampleExportUrl } from "@/lib/api";
import { HOME_FAQS } from "@/lib/faqs";
import { CreditPacks } from "./CreditPacks";
import { Extras } from "./home/Extras";
import { HeroSearch, type HeroPlace } from "./home/HeroSearch";
import { LeadStory } from "./home/LeadStory";
import { GLOBE_NODES, InteractiveGlobe3D } from "./InteractiveGlobe3D";

const COMPARISON_ROWS = [
  ["Finding businesses", "Scroll a map and copy names one by one", "Type a business and a city once"],
  ["Emails and phone numbers", "Open each website by hand", "Collected for you from public pages"],
  ["Knowing what to offer", "Look for problems on every website", "Each website checked, with a service to offer"],
  ["The first message", "Send everyone the same text", "A message and two follow-ups for each business"],
  ["Remembering to follow up", "Notes in different places", "Reminders for who is late and who is due today"],
  ["Keeping the list in order", "Copy and paste into a spreadsheet", "Table, board and map, with CSV and Excel"],
];

const EXAMPLES = [
  { title: "Restaurants in Austin", text: "For online menus, table booking, supplies or marketing", img: "/images/light-restaurants.jpg", href: "/workspace?preset=austin-restaurants" },
  { title: "Dentists in London", text: "For appointment reminders, websites, ads or equipment", img: "/images/light-clinics.jpg", href: "/workspace?preset=london-dental" },
  { title: "Any other business", text: "Type your own, such as plumbers, gyms or schools", img: "/images/light-team.jpg", href: "/workspace" },
];

const H2 = "text-balance text-[32px] font-extrabold leading-[1.06] tracking-[-0.035em] text-[#111216] sm:text-[46px] xl:text-[54px]";
const WRAP = "mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8";
const INLINE_LINK = "font-semibold text-emerald-800 underline underline-offset-4";

export function MarketingLanding() {
  const router = useRouter();
  const [cityId, setCityId] = useState(GLOBE_NODES[0].id);
  const [here, setHere] = useState<[number, number] | null>(null);
  const [place, setPlace] = useState<HeroPlace>({ city: "", region: "", country: "United States" });

  return (
    <div className="overflow-x-clip bg-[#FAF9F5]">
      <section className={`${WRAP} grid items-center gap-10 pb-14 pt-8 sm:pt-12 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)] lg:gap-8 lg:pb-16 lg:pt-6`}>
        <div>
          <h1 className="text-balance text-[42px] font-extrabold leading-[1.02] tracking-[-0.045em] text-[#111216] sm:text-[64px] lg:text-[clamp(50px,5.3vw,78px)]">
            Find businesses to sell to, in any city
          </h1>
          <p className="mt-5 max-w-[34rem] text-[17px] leading-[1.6] text-[#3C404B] sm:text-[19px]">
            Get their public phone numbers and emails, see what each one is missing, and write to them with a message that fits.
          </p>
          <HeroSearch
            place={place}
            onPlace={setPlace}
            onLocated={(p, coords) => {
              setPlace(p);
              setHere(coords);
              const near = GLOBE_NODES.find((n) => n.country === p.country || (n.country === "UAE" && p.country === "United Arab Emirates"));
              if (near) setCityId(near.id);
            }}
          />
          <p className="mt-5 max-w-[36rem] text-[15px] leading-relaxed text-[#3C404B]">
            The first search is free and needs no account. Credit packs start at $5, with no subscription.{" "}
            <a href={getSampleExportUrl("xlsx")} download className={INLINE_LINK}>
              Download a sample list
            </a>
          </p>
        </div>

        <InteractiveGlobe3D
          selectedCityId={cityId}
          here={here}
          onSelectCity={(node) => {
            setCityId(node.id);
            setHere(null);
            setPlace({ city: node.city, region: "", country: node.country === "UAE" ? "United Arab Emirates" : node.country });
          }}
        />
      </section>

      <LeadStory />
      <Extras />

      <section className={`${WRAP} pb-16 sm:pb-24`}>
        <h2 className={H2}>Try a search</h2>
        <div className="mt-8 grid gap-3 sm:gap-4 md:grid-cols-2 lg:grid-cols-[1.35fr_1fr_1fr]">
          {EXAMPLES.map((x, i) => (
            <Link
              key={x.title}
              href={x.href}
              className={`group relative isolate flex h-[168px] items-end overflow-hidden rounded-[22px] bg-[#06281E] sm:h-[300px] lg:h-[400px] ${i === 0 ? "md:col-span-2 lg:col-span-1" : ""}`}
            >
              <Image src={x.img} alt="" fill sizes="(max-width: 767px) 100vw, 560px" className="-z-10 object-cover transition-transform duration-700 group-hover:scale-[1.04]" />
              <span aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-[#06281E] via-[#06281E]/55 to-transparent" />
              <span className="p-5 text-white sm:p-7">
                <span className="block text-[23px] font-extrabold tracking-[-0.02em] sm:text-[28px]" style={{ fontFamily: "var(--font-display)" }}>
                  {x.title}
                </span>
                <span className="mt-1 block max-w-[22rem] text-[15px] leading-snug text-white/90">{x.text}</span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className={`${WRAP} pb-16 sm:pb-24`}>
        <h2 className={H2}>Compared with doing it by hand</h2>
        <div className="mt-8 sm:mt-10">
          <div className="hidden grid-cols-[1fr_1.15fr_1.35fr] text-[15px] font-semibold md:grid">
            <span />
            <span className="px-6 pb-4 pt-5 text-[#4B4F5C]">By hand</span>
            <span className="rounded-t-[22px] bg-[#06281E] px-7 pb-4 pt-5 text-emerald-200">With Toolyconvert Leads</span>
          </div>
          {COMPARISON_ROWS.map(([task, manual, ours], i) => (
            <div key={task} className="border-t border-[#DAD6CA] py-4 md:grid md:grid-cols-[1fr_1.15fr_1.35fr] md:py-0">
              <p className="text-[17px] font-bold text-[#111216] md:py-5 md:pr-4">{task}</p>
              <p className="mt-1 text-[15px] text-[#4B4F5C] md:mt-0 md:px-6 md:py-5">
                <span className="md:hidden">By hand: </span>
                {manual}
              </p>
              <p className={`mt-2 flex items-start gap-2.5 text-[16px] font-semibold text-emerald-800 md:mt-0 md:bg-[#06281E] md:px-7 md:py-5 md:text-white ${i === COMPARISON_ROWS.length - 1 ? "md:rounded-b-[22px]" : ""}`}>
                <Check className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 md:text-emerald-300" strokeWidth={3} />
                {ours}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section id="pricing" className="bg-[#EFEBDF] py-16 sm:py-24">
        <div className={WRAP}>
          <div className="grid items-end gap-4 lg:grid-cols-[1.2fr_1fr]">
            <h2 className={H2}>Pay once, use it when you need it</h2>
            <p className="max-w-xl text-[17px] leading-relaxed text-[#3C404B]">
              One credit is one business with its full contact details. Sign up for 25 free credits, then top up only when you need more.
            </p>
          </div>
          <div className="mt-10">
            <CreditPacks compact onPurchased={() => router.push("/workspace")} />
            <p className="mt-6 text-center text-[16px] text-[#3C404B]">
              <Link href="/pricing" className={INLINE_LINK}>
                See everything a pack includes
              </Link>
            </p>
          </div>
        </div>
      </section>

      <section className={`${WRAP} grid gap-8 py-16 sm:py-24 lg:grid-cols-[1fr_1.6fr] lg:gap-16`}>
        <div className="lg:sticky lg:top-28 lg:self-start">
          <h2 className={H2}>Good to know</h2>
          <p className="mt-4 text-[17px] text-[#3C404B]">
            More answers are on the{" "}
            <Link href="/help" className={INLINE_LINK}>
              help page
            </Link>
            .
          </p>
        </div>
        <div className="border-b border-[#DAD6CA]">
          {HOME_FAQS.map((f, i) => (
            <details key={f.q} open={i === 0} className="group border-t border-[#DAD6CA]">
              <summary className="flex min-h-[68px] cursor-pointer list-none items-center justify-between gap-5 py-4 text-[18px] font-bold leading-snug text-[#111216] sm:text-[20px] [&::-webkit-details-marker]:hidden">
                {f.q}
                <Plus className="h-6 w-6 shrink-0 text-emerald-700 transition-transform duration-200 group-open:rotate-45" />
              </summary>
              <p className="max-w-2xl pb-6 text-[16.5px] leading-relaxed text-[#3C404B]">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="px-3 pb-3 sm:px-6 sm:pb-6">
        <div className="relative isolate mx-auto max-w-[1440px] overflow-hidden rounded-[28px] bg-[#06281E] px-6 py-16 text-white sm:px-14 sm:py-24">
          <svg viewBox="0 0 600 600" aria-hidden="true" className="absolute -right-40 -top-24 -z-10 h-[640px] w-[640px] opacity-40 lg:-right-10 lg:opacity-100">
            {[270, 205, 140, 75].map((r) => (
              <circle key={r} cx="300" cy="300" r={r} fill="none" stroke="#1B5B46" strokeWidth="1.5" />
            ))}
            {[[300, 95], [165, 262], [412, 384], [498, 188], [225, 300], [300, 440], [372, 278]].map(([x, y], i) => (
              <circle key={x + y} cx={x} cy={y} r={i % 3 === 0 ? 9 : 6} fill={i % 3 === 0 ? "#FFCC5C" : "#6EE7B7"} />
            ))}
          </svg>
          <h2 className="max-w-3xl text-balance text-[40px] font-extrabold leading-[1.02] tracking-[-0.04em] sm:text-[64px] xl:text-[76px]">
            Your next customer is already on the map
          </h2>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/workspace" className="inline-flex min-h-14 items-center rounded-2xl bg-white px-7 text-[17px] font-bold text-[#06281E] transition-colors hover:bg-emerald-100">
              Find leads
            </Link>
            <Link href="/features" className="inline-flex min-h-14 items-center rounded-2xl border border-white/35 px-7 text-[17px] font-bold text-white transition-colors hover:border-white">
              See all features
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

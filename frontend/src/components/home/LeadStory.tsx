"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { FindScene, FollowScene, InspectScene, WriteScene } from "./scenes";

const STEPS = [
  {
    title: "Find them on the map",
    text: "Type a business and a city. You get their public phone numbers and emails, with the best ones first.",
    Scene: FindScene,
  },
  {
    title: "See what they are missing",
    text: "We open the first page of each website and check it: padlock, phone layout, speed, booking and more. Every fault comes with a service you could offer.",
    Scene: InspectScene,
  },
  {
    title: "Write about their problem, not yours",
    text: "The message starts with what we found. Send it from your own WhatsApp or email, then make a proposal with your logo and prices.",
    Scene: WriteScene,
  },
  {
    title: "Follow up until you win",
    text: "Reminders tell you who to contact today. Notes and stages keep every business moving from new to won.",
    Scene: FollowScene,
  },
];

/** One made-up restaurant, from the map to a won sale. The stage stays put on laptops and changes as you scroll. */
export function LeadStory() {
  const [active, setActive] = useState(0);
  const steps = useRef<(HTMLLIElement | null)[]>([]);

  useEffect(() => {
    const seen = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.step));
      },
      { rootMargin: "-48% 0px -48% 0px" }
    );
    steps.current.forEach((el) => el && seen.observe(el));
    return () => seen.disconnect();
  }, []);

  const Active = STEPS[active].Scene;

  return (
    <section className="bg-[#06281E] text-white">
      <div className="mx-auto max-w-[1320px] px-4 py-16 sm:px-6 sm:py-24 lg:px-8 lg:pb-10">
        <h2 className="max-w-4xl text-balance text-[34px] font-extrabold leading-[1.05] tracking-[-0.035em] sm:text-[52px] xl:text-[64px]">
          Follow one lead, from a pin on the map to a paying customer
        </h2>
        <p className="mt-5 max-w-xl text-[16px] leading-relaxed text-emerald-100/85 sm:text-[18px]">
          Copper Kettle Kitchen is a made-up restaurant. The steps are exactly what the app does.
        </p>

        <div className="mt-10 lg:mt-4 lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-14 xl:gap-20">
          <ol className="space-y-12 md:space-y-20 lg:space-y-0">
            {STEPS.map((s, i) => (
              <li
                key={s.title}
                data-step={i}
                ref={(el) => {
                  steps.current[i] = el;
                }}
                className={`lg:flex lg:min-h-[78vh] lg:flex-col lg:justify-center lg:transition-opacity lg:duration-500 ${
                  i === active ? "lg:opacity-100" : "lg:opacity-45"
                }`}
              >
                <div className="md:grid md:grid-cols-[auto_1fr] md:gap-6 lg:block">
                  <span className="flex h-11 w-11 items-center justify-center rounded-full border border-emerald-300/50 text-[17px] font-extrabold text-emerald-200">
                    {i + 1}
                  </span>
                  <div>
                    <h3 className="mt-4 text-balance text-[26px] font-extrabold leading-[1.1] tracking-[-0.025em] sm:text-[34px] md:mt-0 lg:mt-5 xl:text-[42px]">
                      {s.title}
                    </h3>
                    <p className="mt-3 max-w-lg text-[16px] leading-relaxed text-emerald-100/85 sm:text-[17.5px]">{s.text}</p>
                  </div>
                </div>
                <div aria-hidden="true" className="mt-6 h-[470px] overflow-hidden rounded-[22px] sm:h-[540px] lg:hidden">
                  <s.Scene />
                </div>
              </li>
            ))}
          </ol>

          <div aria-hidden="true" className="hidden lg:block">
            <div className="sticky top-[calc(50vh-min(310px,50vh-100px)+32px)] mb-[calc(39vh-min(310px,50vh-100px))] mt-[calc(39vh-min(310px,50vh-100px))] h-[min(620px,calc(100vh-200px))] min-h-[470px] overflow-hidden rounded-[28px] ring-8 ring-white/10">
              <AnimatePresence initial={false}>
                <motion.div
                  key={active}
                  className="absolute inset-0"
                  initial={{ clipPath: "inset(100% 0 0 0)" }}
                  animate={{ clipPath: "inset(0% 0 0 0)" }}
                  exit={{ opacity: 0.99 }}
                  transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                >
                  <Active />
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

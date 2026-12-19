"use client";

import { useState } from "react";
import { PRODUCT_TOUR } from "@/lib/productTour";
import { ProductShot } from "./ProductShot";

/** Four real screens, one at a time. */
export function ProductTour() {
  const [active, setActive] = useState(0);
  const shot = PRODUCT_TOUR[active];
  return (
    <div>
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap" role="group" aria-label="Choose a screen">
        {PRODUCT_TOUR.map((s, i) => (
          <button
            key={s.id}
            type="button"
            aria-pressed={i === active}
            onClick={() => setActive(i)}
            className={`min-h-11 rounded-xl border px-4 text-[15px] font-semibold ${
              i === active
                ? "border-[#111216] bg-[#111216] text-white"
                : "border-[#E4E1D8] bg-white text-[#111216] hover:border-[#111216]"
            }`}
          >
            {s.tab}
          </button>
        ))}
      </div>
      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,3fr)] lg:gap-8">
        <div aria-live="polite">
          <h3 className="text-[21px] font-bold leading-snug text-[#111216]">{shot.title}</h3>
          <p className="mt-2 text-[15.5px] leading-relaxed text-[#4B4F5C]">{shot.text}</p>
        </div>
        <ProductShot key={shot.id} id={shot.id} alt={shot.alt} />
      </div>
    </div>
  );
}

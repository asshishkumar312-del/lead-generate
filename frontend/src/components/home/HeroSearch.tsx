"use client";

import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Loader2, LocateFixed, Search } from "lucide-react";
import { fetchCategories, suggestPlaces } from "@/lib/api";
import { findMyCity } from "@/lib/locate";
import { COUNTRIES, guessCountry, suggestBusinessTypes } from "@/lib/searchOptions";
import { SuggestField } from "../SuggestField";

export interface HeroPlace {
  city: string;
  region: string;
  country: string;
}

const LABEL = "block text-[13px] text-[#4B4F5C]";
const INPUT =
  "mt-0.5 h-9 w-full min-w-0 bg-transparent text-[16px] font-semibold text-[#111216] outline-none placeholder:font-normal placeholder:text-[#5F6472]";
const CELL = "relative rounded-2xl px-3.5 pb-1.5 pt-2.5 transition-colors focus-within:bg-[#F3F1EA]";

export function HeroSearch({
  place,
  onPlace,
  onLocated,
}: {
  place: HeroPlace;
  onPlace: (p: HeroPlace) => void;
  onLocated: (p: HeroPlace, coords: [number, number]) => void;
}) {
  const router = useRouter();
  const [business, setBusiness] = useState("Restaurants");
  const [trades, setTrades] = useState<string[]>([]);
  const [locating, setLocating] = useState(false);
  const [note, setNote] = useState("");
  const businessRef = useRef<HTMLInputElement>(null);
  const cityRef = useRef<HTMLInputElement>(null);
  const touched = useRef(false);

  async function locate(auto = false) {
    setLocating(true);
    setNote("");
    try {
      const { city, coords } = await findMyCity();
      if (auto && touched.current) return; // never replace what the visitor chose
      onLocated({ city: city.name, region: city.region || "", country: city.country || place.country }, coords);
    } catch (err) {
      if (!auto) setNote(err instanceof Error ? err.message : "Type your city instead.");
    } finally {
      setLocating(false);
    }
  }

  const start = useEffectEvent(() => {
    onPlace({ city: "", region: "", country: guessCountry() });
    void locate(true);
  });
  useEffect(() => {
    fetchCategories()
      .then((data) => setTrades(data.trades))
      .catch(() => {});
    const timer = setTimeout(start, 300);
    return () => clearTimeout(timer);
  }, []);

  function search(e: React.FormEvent) {
    e.preventDefault();
    if (business.trim().length < 2) {
      setNote("Type a kind of business, such as dentists.");
      businessRef.current?.focus();
      return;
    }
    if (place.city.trim().length < 2) {
      setNote("Type a city to search in.");
      cityRef.current?.focus();
      return;
    }
    const query = new URLSearchParams({ q: business.trim(), city: place.city.trim(), region: place.region, country: place.country });
    router.push(`/workspace?${query}`);
  }

  return (
    <form
      onSubmit={search}
      onFocus={() => {
        touched.current = true;
      }}
      className="relative z-20 mt-7 max-w-[680px] rounded-[24px] bg-white p-2 shadow-[0_30px_60px_-30px_rgba(6,40,30,.45)] ring-1 ring-[#DAD6CA]"
    >
      <div className="grid sm:grid-cols-[1.1fr_1.15fr_1fr]">
        <div className={CELL}>
          <label htmlFor="hero-business" className={LABEL}>
            Business type
          </label>
          <SuggestField
            id="hero-business"
            inputRef={businessRef}
            value={business}
            onText={setBusiness}
            onPick={(s) => setBusiness(s.name)}
            load={(text) => suggestBusinessTypes(text, trades, true)}
            delay={0}
            openOnFocus
            onClick={(e) => e.currentTarget.select()}
            placeholder="Any kind"
            maxLength={80}
            listClassName="w-full min-w-[260px]"
            className={INPUT}
          />
        </div>
        <div className={`${CELL} max-sm:border-t max-sm:border-[#ECE9E0]`}>
          <label htmlFor="hero-city" className={LABEL}>
            City
          </label>
          <div className="pr-9">
            <SuggestField
              id="hero-city"
              inputRef={cityRef}
              value={place.city}
              onText={(city) => {
                onPlace({ ...place, city, region: "" });
                setNote("");
              }}
              onPick={(s) => onPlace({ city: s.name, region: s.region || "", country: s.country || place.country })}
              load={(query) => suggestPlaces({ kind: "city", query, country: place.country })}
              placeholder={locating ? "Finding you" : "Your city"}
              maxLength={100}
              autoCapitalize="words"
              listClassName="w-[calc(100%+2.25rem)] min-w-[260px]"
              className={INPUT}
            />
          </div>
          <button
            type="button"
            onClick={() => void locate()}
            disabled={locating}
            aria-label="Use my location"
            title="Use my location"
            className="absolute bottom-0.5 right-1 flex h-11 w-11 items-center justify-center rounded-xl text-emerald-700 hover:bg-emerald-50"
          >
            {locating ? <Loader2 className="h-5 w-5 animate-spin" /> : <LocateFixed className="h-5 w-5" />}
          </button>
        </div>
        <label className={`${CELL} max-sm:border-t max-sm:border-[#ECE9E0]`}>
          <span className={LABEL}>Country</span>
          <select
            value={place.country}
            onChange={(e) => onPlace({ city: "", region: "", country: e.target.value })}
            className={`${INPUT} -ml-1 text-ellipsis`}
          >
            {(COUNTRIES.includes(place.country) ? COUNTRIES : [place.country, ...COUNTRIES]).map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
      </div>
      <button
        type="submit"
        className="mt-1 flex min-h-14 w-full items-center justify-center gap-2.5 rounded-[17px] bg-emerald-700 text-[17px] font-bold text-white transition-colors hover:bg-emerald-800"
      >
        <Search className="h-5 w-5" strokeWidth={2.5} />
        Find leads
      </button>
      <p role="status" className={note ? "px-3 pb-1 pt-2.5 text-[14px] font-medium text-rose-700" : "sr-only"}>
        {note}
      </p>
    </form>
  );
}

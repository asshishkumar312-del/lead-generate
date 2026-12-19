import { BellRing, FileSpreadsheet, MessageCircle } from "lucide-react";
import { ScoreRing } from "./scenes";

const REACH: [string, number][] = [["Public email", 18], ["Phone number", 14], ["WhatsApp mobile", 6], ["Address and hours", 4]];
const NEED: [string, number][] = [["Not set up for phones", 12], ["No secure padlock", 10], ["No online booking", 10], ["Five smaller faults", 18]];
const WEEK = [0, 2, 0, 0, 1, 0, 3];
const SHEET = [
  ["Business", "Phone", "What to fix", "Score"],
  ["Copper Kettle Kitchen", "+1 512-555-0102", "No secure padlock", "92"],
  ["Casa Violeta", "+1 512-555-0106", "No website", "69"],
  ["Juniper Table", "+1 512-555-0101", "No online booking", "69"],
  ["Saltbush Grill", "+1 512-555-0105", "Not set up for phones", "63"],
];
const H3 = "text-[24px] font-extrabold leading-[1.12] tracking-[-0.025em] sm:text-[30px]";
const PANEL = "rounded-[26px] p-6 sm:p-9";

function Bars({ title, rows, color }: { title: string; rows: [string, number][]; color: string }) {
  return (
    <div>
      <p className="flex justify-between text-[15px] font-bold">
        {title} <span className="tabular-nums">{rows.reduce((n, r) => n + r[1], 0)} of 50</span>
      </p>
      <ul className="mt-3 space-y-2.5">
        {rows.map(([label, points]) => (
          <li key={label} className="text-[14.5px] text-[#272A34]">
            <span className="flex justify-between">
              {label} <span className="tabular-nums">{points}</span>
            </span>
            <span className="mt-1 block h-1.5 rounded-full bg-[#111216]/10">
              <span className={`block h-full rounded-full ${color}`} style={{ width: `${(points / 18) * 100}%` }} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** What else is in the app. Each panel shows the thing itself, with made-up data. */
export function Extras() {
  return (
    <section className="mx-auto max-w-[1320px] px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
      <h2 className="max-w-3xl text-balance text-[32px] font-extrabold leading-[1.06] tracking-[-0.035em] text-[#111216] sm:text-[46px] xl:text-[54px]">
        A list you can trust and keep using
      </h2>
      <div className="mt-8 grid gap-3 sm:mt-12 sm:gap-4 lg:grid-cols-12">
        <article className={`${PANEL} bg-[#EFEBDF] text-[#111216] lg:col-span-7`}>
          <div className="flex items-start justify-between gap-5">
            <div>
              <h3 className={H3}>Every score shows its working</h3>
              <p className="mt-2 max-w-md text-[16px] leading-relaxed text-[#3C404B]">
                Half is how easy they are to reach. Half is how much you could help.
              </p>
            </div>
            <ScoreRing score={92} size={84} />
          </div>
          <div className="mt-8 grid gap-8 sm:grid-cols-2">
            <Bars title="Easy to reach" rows={REACH} color="bg-emerald-700" />
            <Bars title="Needs your help" rows={NEED} color="bg-rose-600" />
          </div>
        </article>

        <article className={`${PANEL} flex flex-col justify-between gap-8 bg-emerald-700 text-white lg:col-span-5`}>
          <div>
            <h3 className={H3}>Phone numbers that work from anywhere</h3>
            <p className="mt-2 text-[16px] leading-relaxed text-emerald-50">
              We add the country code and check the number is a valid one. Mobiles open in WhatsApp with one tap.
            </p>
          </div>
          <div>
            <p className="text-[19px] tabular-nums text-emerald-100 line-through decoration-2 sm:text-[22px]">(512) 555-0147</p>
            <p
              className="mt-1 whitespace-nowrap text-[clamp(25px,7.4vw,42px)] font-extrabold tabular-nums leading-none tracking-[-0.035em] lg:text-[clamp(28px,3vw,42px)]"
              style={{ fontFamily: "var(--font-display)" }}
            >
              +1 512-555-0147
            </p>
            <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-[15px] font-bold text-emerald-800">
              <MessageCircle className="h-4 w-4" /> Opens in WhatsApp
            </p>
          </div>
        </article>

        <article className={`${PANEL} flex flex-col justify-between gap-8 bg-[#06281E] text-white lg:col-span-5`}>
          <div>
            <h3 className={H3}>New businesses come to you</h3>
            <p className="mt-2 text-[16px] leading-relaxed text-emerald-100/90">
              Lead Watch runs your search again and keeps only the ones you don&apos;t have. Nothing new costs nothing.
            </p>
          </div>
          <div>
            <div className="flex h-28 items-end gap-2" aria-hidden="true">
              {WEEK.map((n, i) => (
                <span key={i} className="flex flex-1 flex-col items-center gap-2 text-[13px] text-emerald-100/80">
                  {n ? <b className="text-[16px] text-[#FFCC5C]">{n}</b> : null}
                  <span className={`w-full rounded-md ${n ? "bg-[#FFCC5C]" : "bg-white/15"}`} style={{ height: n ? n * 18 : 5 }} />
                  {"MTWTFSS"[i]}
                </span>
              ))}
            </div>
            <p className="mt-4 flex items-center gap-2 text-[15px] font-semibold">
              <BellRing className="h-4 w-4 text-[#FFCC5C]" /> Example week: 6 new restaurants
            </p>
          </div>
        </article>

        <article className="overflow-hidden rounded-[26px] bg-white p-6 pb-0 text-[#111216] ring-1 ring-[#DAD6CA] sm:p-9 sm:pb-0 lg:col-span-7">
          <h3 className={H3}>Your list, in any form you like</h3>
          <p className="mt-2 max-w-lg text-[16px] leading-relaxed text-[#3C404B]">
            Work in a table, a board or a map. Or download it for Excel or Google Sheets.
          </p>
          <div className="-mr-6 mt-7 overflow-hidden rounded-tl-xl border-l border-t border-[#CFCABB] sm:-mr-9" aria-hidden="true">
            <p className="flex items-center gap-2 bg-[#107C41] px-4 py-2.5 text-[14px] font-semibold text-white">
              <FileSpreadsheet className="h-4 w-4" /> Restaurants in Austin.xlsx
            </p>
            <table className="w-full min-w-[580px] border-collapse text-left text-[14px]">
              <tbody>
                {SHEET.map((row, i) => (
                  <tr key={row[0]} className={i === 0 ? "bg-[#E7F1EA] font-bold" : ""}>
                    <td className="w-9 border border-[#E4E1D8] bg-[#F3F1EA] text-center text-[12px] font-normal text-[#4B4F5C]">{i + 1}</td>
                    {row.map((cell) => (
                      <td key={cell} className="whitespace-nowrap border border-[#E4E1D8] px-3 py-2.5">
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>
      </div>
      <p className="mt-4 text-[14px] text-[#4B4F5C]">All businesses shown here are made up.</p>
    </section>
  );
}

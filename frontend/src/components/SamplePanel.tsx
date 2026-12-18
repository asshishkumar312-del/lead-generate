import { Download, FileSpreadsheet } from "lucide-react";
import { getSampleExportUrl } from "@/lib/api";

// Rows from the sample file (backend/sample_data.py). Made-up businesses.
const ROWS = [
  { name: "Juniper Table", phone: "+1 512-555-0101", email: "hello@juniper-table…", best: "WhatsApp" },
  { name: "Copper Kettle Kitchen", phone: "+1 512-555-0102", email: "info@copperkettle…", best: "WhatsApp" },
  { name: "Harbor Street Pizza", phone: "+1 512-555-0108", email: "", best: "Phone call" },
];

const BUTTON =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#D5D1C5] bg-white text-[14px] font-semibold text-[#111216] hover:border-emerald-600";

export function SamplePanel({ message }: { message: string }) {
  return (
    <aside className="space-y-5">
      <div className="paper-card rounded-2xl p-5">
        <h2 className="text-[17px] font-bold text-[#111216]">What you get</h2>
        <p className="mt-1 text-[13.5px] text-[#4B4F5C]">
          One row per business, with the contact details we find and messages to send.
        </p>
        <ul className="mt-3 divide-y divide-[#ECE9E0] rounded-xl border border-[#E4E1D8]">
          {ROWS.map((r) => (
            <li key={r.name} className="px-3.5 py-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <span className="truncate text-[14px] font-semibold text-[#111216]">{r.name}</span>
                <span className="shrink-0 text-[12px] font-semibold text-emerald-700">{r.best}</span>
              </div>
              <div className="mt-0.5 truncate text-[13px] tabular-nums text-[#4B4F5C]">
                {r.phone}
                {r.email ? ` · ${r.email}` : ""}
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-2.5 text-[13px] text-[#4B4F5C]">Made-up businesses. Download the full sample file:</p>
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          <a href={getSampleExportUrl("xlsx")} download className={BUTTON}>
            <FileSpreadsheet className="h-4 w-4 text-emerald-700" />
            Excel
          </a>
          <a href={getSampleExportUrl("csv")} download className={BUTTON}>
            <Download className="h-4 w-4 text-emerald-700" />
            CSV
          </a>
        </div>
      </div>

      <div className="paper-card rounded-2xl p-5">
        <h2 className="text-[17px] font-bold text-[#111216]">Your WhatsApp message</h2>
        <p className="mt-2 rounded-xl rounded-tl-sm bg-emerald-50 p-3.5 text-[14px] leading-relaxed text-[#272A34]">
          {message}
        </p>
        <p className="mt-2 text-[13px] text-[#4B4F5C]">
          Each business gets its own version. You can edit it before sending.
        </p>
      </div>
    </aside>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  CreditCard,
  Download,
  FolderKanban,
  Radar,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { fetchRuns, getSampleExportUrl } from "@/lib/api";
import type { CrawlRunSummary } from "@/lib/types";

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
}

const STATIC_COMMANDS = [
  {
    id: "go-workspace",
    group: "Navigation",
    title: "Open Lead Studio (New Search)",
    subtitle: "Start a 4-step qualification brief",
    href: "/workspace",
    icon: Radar,
  },
  {
    id: "go-runs",
    group: "Navigation",
    title: "Campaign Archive",
    subtitle: "Browse all saved lead sheets and exports",
    href: "/runs",
    icon: FolderKanban,
  },
  {
    id: "go-pricing",
    group: "Navigation",
    title: "Pricing & Outbound ROI Calculator",
    subtitle: "Credit packs from $5, no subscription",
    href: "/pricing",
    icon: CreditCard,
  },
  {
    id: "preset-austin",
    group: "Quick Presets",
    title: "Preset: Restaurants in Austin, US",
    subtitle: "Launch hospitality discovery brief",
    href: "/workspace?preset=austin-restaurants",
    icon: Sparkles,
  },
  {
    id: "preset-london",
    group: "Quick Presets",
    title: "Preset: Dental Clinics in London, UK",
    subtitle: "Launch private clinic discovery brief",
    href: "/workspace?preset=london-dental",
    icon: Sparkles,
  },
  {
    id: "preset-bengaluru",
    group: "Quick Presets",
    title: "Preset: Cafes in Bengaluru, India",
    subtitle: "Launch coffee & bakery discovery brief",
    href: "/workspace?preset=bengaluru-cafes",
    icon: Sparkles,
  },
];

export function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [runs, setRuns] = useState<CrawlRunSummary[]>([]);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    fetchRuns()
      .then((list) => setRuns(list.slice(0, 6)))
      .catch(() => setRuns([]));
  }, [open]);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    const runItems = runs.map((r) => ({
      id: `run-${r.id}`,
      group: "Saved Campaigns",
      title: `${r.category} · ${r.city}, ${r.country}`,
      subtitle: `${r.lead_count} leads · ${r.pitch_goal}`,
      href: `/runs/${r.id}`,
      icon: FolderKanban,
    }));

    const all = [...STATIC_COMMANDS, ...runItems];
    if (!q) return all;
    return all.filter(
      (it) =>
        it.title.toLowerCase().includes(q) ||
        it.subtitle.toLowerCase().includes(q) ||
        it.group.toLowerCase().includes(q)
    );
  }, [query, runs]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#111216]/35 px-4 pt-24 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-[#DFDCD2] bg-white shadow-[0_32px_80px_-20px_rgba(17,18,22,0.3)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-[#ECE9E0] px-4 py-3.5">
          <Search className="h-4 w-4 text-[#7C8190]" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a niche preset, campaign sheet, or page..."
            className="flex-1 bg-transparent text-[14px] text-[#111216] outline-none placeholder:text-[#9CA3AF]"
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-[#E4E1D8] p-1 text-[#7C8190] hover:text-[#111216]"
            aria-label="Close command palette"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {items.length === 0 ? (
            <p className="px-4 py-8 text-center text-[13px] text-[#7C8190]">
              No matching commands or campaigns.
            </p>
          ) : (
            items.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onClose();
                  router.push(item.href);
                }}
                className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-[#FAF9F5]"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E4E1D8] bg-[#FAF9F5] text-emerald-700">
                    <item.icon className="h-4 w-4" />
                  </span>
                  <div>
                    <div className="text-[13px] font-semibold text-[#111216]">
                      {item.title}
                    </div>
                    <div className="text-[11.5px] text-[#7C8190]">
                      {item.subtitle}
                    </div>
                  </div>
                </div>
                <ArrowRight className="h-3.5 w-3.5 text-[#9CA3AF]" />
              </button>
            ))
          )}

          <a
            href={getSampleExportUrl()}
            download
            onClick={onClose}
            className="mt-1 flex w-full items-center justify-between rounded-xl border-t border-[#ECE9E0] px-3 py-2.5 text-left transition-colors hover:bg-[#FAF9F5]"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                <Download className="h-4 w-4" />
              </span>
              <div>
                <div className="text-[13px] font-semibold text-[#111216]">
                  Download Sample Excel (.xlsx) Workbook
                </div>
                <div className="text-[11.5px] text-[#7C8190]">
                  Inspect formatted columns &amp; outreach playbooks
                </div>
              </div>
            </div>
            <span className="font-mono text-[10.5px] font-semibold text-emerald-700">
              .XLSX
            </span>
          </a>
        </div>

        <div className="flex items-center justify-between border-t border-[#ECE9E0] bg-[#FAF9F5] px-4 py-2 font-mono text-[10.5px] text-[#7C8190]">
          <span>Press ESC to close</span>
          <span>Toolyconvert Leads Quick Jump</span>
        </div>
      </div>
    </div>
  );
}

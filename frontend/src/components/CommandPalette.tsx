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
    title: "New search",
    subtitle: "Choose a business type and a city",
    href: "/workspace",
    icon: Radar,
  },
  {
    id: "go-runs",
    group: "Navigation",
    title: "Saved lists",
    subtitle: "Open or download your lists",
    href: "/runs",
    icon: FolderKanban,
  },
  {
    id: "go-pricing",
    group: "Navigation",
    title: "Pricing",
    subtitle: "Credit packs from $5, no subscription",
    href: "/pricing",
    icon: CreditCard,
  },
  {
    id: "preset-austin",
    group: "Quick Presets",
    title: "Restaurants in Austin",
    subtitle: "Example search",
    href: "/workspace?preset=austin-restaurants",
    icon: Sparkles,
  },
  {
    id: "preset-london",
    group: "Quick Presets",
    title: "Dentists in London",
    subtitle: "Example search",
    href: "/workspace?preset=london-dental",
    icon: Sparkles,
  },
  {
    id: "preset-bengaluru",
    group: "Quick Presets",
    title: "Cafes in Bengaluru",
    subtitle: "Example search",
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
      title: `${r.category.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase())} in ${r.city}, ${r.country}`,
      subtitle: `${r.lead_count} businesses. Offer: ${r.pitch_goal}`,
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
          <Search className="h-4 w-4 text-[#5F6472]" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search pages and saved lists"
            className="flex-1 bg-transparent text-[14px] text-[#111216] outline-none placeholder:text-[#5F6472]"
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-[#E4E1D8] p-1 text-[#5F6472] hover:text-[#111216]"
            aria-label="Close command palette"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {items.length === 0 ? (
            <p className="px-4 py-8 text-center text-[14px] text-[#5F6472]">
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
                    <div className="text-[14px] font-semibold text-[#111216]">
                      {item.title}
                    </div>
                    <div className="text-[12px] text-[#5F6472]">
                      {item.subtitle}
                    </div>
                  </div>
                </div>
                <ArrowRight className="h-3.5 w-3.5 text-[#5F6472]" />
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
                <div className="text-[14px] font-semibold text-[#111216]">
                  Download Sample Excel (.xlsx) Workbook
                </div>
                <div className="text-[12px] text-[#5F6472]">
                  Inspect formatted columns &amp; outreach playbooks
                </div>
              </div>
            </div>
            <span className="text-[12px] font-semibold text-emerald-700">
              .XLSX
            </span>
          </a>
        </div>

        <div className="flex items-center justify-between border-t border-[#ECE9E0] bg-[#FAF9F5] px-4 py-2 text-[12px] text-[#5F6472]">
          <span>Press ESC to close</span>
          <span>Toolyconvert Leads Quick Jump</span>
        </div>
      </div>
    </div>
  );
}

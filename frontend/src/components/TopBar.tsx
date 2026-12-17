"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Command, CreditCard, FolderKanban, Radar, Sparkles } from "lucide-react";
import { fetchHealth, fetchUsageStats } from "@/lib/api";
import { CommandPalette } from "./CommandPalette";

interface TopBarProps {
  activeTab?: "home" | "workspace" | "runs" | "pricing" | "detail";
  runCount?: number;
}

const PLAN_QUOTAS: Record<string, number> = {
  "Starter Plan": 500,
  "Growth Plan": 3000,
  "Growth Trial": 3000,
  "Agency Scale Plan": 15000,
};

export function TopBar({ activeTab = "home", runCount }: TopBarProps) {
  const [engineOnline, setEngineOnline] = useState<boolean | null>(null);
  const [activePlan, setActivePlan] = useState<string>("Growth Trial");
  const [leadsUsed, setLeadsUsed] = useState<number | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);

  useEffect(() => {
    let mounted = true;
    fetchHealth()
      .then(() => {
        if (mounted) setEngineOnline(true);
      })
      .catch(() => {
        if (mounted) setEngineOnline(false);
      });
    fetchUsageStats()
      .then((u) => {
        if (mounted) setLeadsUsed(u.total_leads);
      })
      .catch(() => {});
    try {
      const saved = window.localStorage.getItem("vantage_plan");
      if (saved) setActivePlan(saved);
    } catch {
      // ignore
    }
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setPaletteOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const quota = PLAN_QUOTAS[activePlan] || 3000;

  const navItems = [
    { id: "home", label: "Overview", href: "/" },
    { id: "workspace", label: "Lead Studio", href: "/workspace", icon: Radar },
    { id: "runs", label: "Campaigns", href: "/runs", icon: FolderKanban, badge: runCount },
    { id: "pricing", label: "Pricing", href: "/pricing", icon: CreditCard },
  ] as const;

  return (
    <>
      <header className="sticky top-0 z-40 px-4 pt-3 sm:px-6 lg:px-8">
        <div className="mx-auto flex h-14 max-w-[1320px] items-center justify-between rounded-2xl border border-[#E4E1D8] bg-white/90 px-4 shadow-[0_10px_30px_-14px_rgba(17,18,22,0.12)] backdrop-blur-xl sm:px-5">
          <div className="flex items-center gap-6">
            <Link href="/" className="group flex items-center gap-2.5">
              <span className="relative flex h-7 w-7 items-center justify-center rounded-lg bg-[#111216] text-emerald-400 shadow-sm transition-transform duration-200 group-hover:scale-105">
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="1.4" strokeOpacity="0.65" />
                  <circle cx="8" cy="8" r="2.2" fill="currentColor" />
                  <path d="M8 1v2.5M8 12.5V15M1 8h2.5M12.5 8H15" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                </svg>
              </span>
              <span className="text-[14.5px] font-bold tracking-[-0.02em] text-[#111216]">
                VANTAGE
              </span>
              <span className="hidden rounded-md border border-[#E4E1D8] bg-[#FAF9F5] px-1.5 py-0.5 font-mono text-[9.5px] font-semibold uppercase tracking-wider text-emerald-700 sm:inline">
                PRO
              </span>
            </Link>

            <nav className="hidden items-center gap-1 md:flex">
              {navItems.map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-medium transition-all ${
                      isActive
                        ? "bg-[#111216] text-white"
                        : "text-[#4B4F5C] hover:bg-[#F3F1EA] hover:text-[#111216]"
                    }`}
                  >
                    {item.label}
                    {"badge" in item && typeof item.badge === "number" && item.badge > 0 ? (
                      <span
                        className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] ${
                          isActive
                            ? "bg-emerald-400/20 text-emerald-300"
                            : "bg-[#E4E1D8] text-[#111216]"
                        }`}
                      >
                        {item.badge}
                      </span>
                    ) : null}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="hidden items-center gap-2 rounded-lg border border-[#E4E1D8] bg-[#FAF9F5] px-2.5 py-1.5 text-[11.5px] font-medium text-[#4B4F5C] transition-colors hover:border-[#111216] hover:text-[#111216] lg:inline-flex"
            >
              <Command className="h-3 w-3" />
              <span>Quick Jump</span>
              <kbd className="rounded border border-[#DFDCD2] bg-white px-1 font-mono text-[10px] text-[#7C8190]">
                Ctrl K
              </kbd>
            </button>

            <div className="hidden items-center gap-2 rounded-full border border-[#E4E1D8] bg-[#FAF9F5] px-3 py-1 text-[11px] md:inline-flex">
              <span
                className={`h-2 w-2 rounded-full ${
                  engineOnline === true
                    ? "bg-emerald-500"
                    : engineOnline === false
                    ? "bg-rose-500"
                    : "bg-amber-500 animate-pulse"
                }`}
              />
              <span className="font-mono font-semibold tabular-nums text-emerald-700">
                {leadsUsed !== null ? `${leadsUsed} / ${quota.toLocaleString()}` : activePlan}
              </span>
            </div>

            <Link
              href="/workspace"
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-[12.5px] font-semibold text-white shadow-sm transition-all hover:bg-emerald-700"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Launch App
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </>
  );
}

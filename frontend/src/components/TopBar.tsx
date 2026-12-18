"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  Coins,
  Command,
  CreditCard,
  FolderKanban,
  LogIn,
  Menu,
  Radar,
  Sparkles,
  UserCheck,
  X,
} from "lucide-react";
import {
  fetchCurrentUser,
  fetchHealth,
  getCachedUser,
} from "@/lib/api";
import type { UserAccount } from "@/lib/types";
import { CommandPalette } from "./CommandPalette";

interface TopBarProps {
  activeTab?: "home" | "workspace" | "runs" | "pricing" | "detail";
  runCount?: number;
}

export function TopBar({ activeTab = "home", runCount }: TopBarProps) {
  const [engineOnline, setEngineOnline] = useState<boolean | null>(null);
  const [user, setUser] = useState<UserAccount | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    let mounted = true;
    const cached = getCachedUser();
    if (cached) setUser(cached);

    fetchHealth()
      .then(() => {
        if (mounted) setEngineOnline(true);
      })
      .catch(() => {
        if (mounted) setEngineOnline(false);
      });

    fetchCurrentUser()
      .then((u) => {
        if (mounted) setUser(u);
      })
      .catch(() => {});

    function onAuthChanged(e: Event) {
      const custom = e as CustomEvent<UserAccount | null>;
      setUser(custom.detail ?? getCachedUser());
    }
    window.addEventListener("vantage_auth_changed", onAuthChanged);

    return () => {
      mounted = false;
      window.removeEventListener("vantage_auth_changed", onAuthChanged);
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

  const navItems = [
    { id: "home", label: "Overview", href: "/" },
    { id: "workspace", label: "Lead Studio", href: "/workspace", icon: Radar },
    { id: "runs", label: "Saved Lists", href: "/runs", icon: FolderKanban, badge: runCount },
    { id: "pricing", label: "Pricing", href: "/pricing", icon: CreditCard },
  ] as const;

  return (
    <>
      <header className="sticky top-0 z-40 px-3 pt-2.5 sm:px-6 sm:pt-3 lg:px-8">
        <div className="mx-auto flex h-14 max-w-[1320px] items-center justify-between gap-2 rounded-2xl border border-[#E4E1D8] bg-white/95 px-3 shadow-[0_10px_30px_-14px_rgba(17,18,22,0.12)] backdrop-blur-xl sm:px-5">
          <div className="flex min-w-0 items-center gap-3 md:gap-6">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E4E1D8] bg-[#FAF9F5] text-[#111216] md:hidden"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>

            <Link href="/" className="group flex shrink-0 items-center gap-2">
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

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="hidden items-center gap-2 rounded-lg border border-[#E4E1D8] bg-[#FAF9F5] px-2.5 py-1.5 text-[11.5px] font-medium text-[#4B4F5C] transition-colors hover:border-[#111216] hover:text-[#111216] xl:inline-flex"
            >
              <Command className="h-3 w-3" />
              <span>Quick Jump</span>
              <kbd className="rounded border border-[#DFDCD2] bg-white px-1 font-mono text-[10px] text-[#7C8190]">
                Ctrl K
              </kbd>
            </button>

            {user ? (
              <>
                <Link
                  href="/account"
                  className="hidden items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50/90 px-3 py-1 text-[11.5px] font-semibold text-emerald-900 transition-colors hover:bg-emerald-100 sm:inline-flex"
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      engineOnline === false ? "bg-rose-500" : "bg-emerald-500"
                    }`}
                  />
                  <Coins className="h-3.5 w-3.5 text-emerald-700" />
                  <span className="font-mono tabular-nums">
                    {user.credits_remaining.toLocaleString()} credits
                  </span>
                  <span className="text-emerald-700/70">·</span>
                  <span>{user.plan_label}</span>
                </Link>

                <Link
                  href="/account"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E1D8] bg-[#FAF9F5] px-2.5 py-1.5 text-[12px] font-semibold text-[#111216] hover:border-[#111216]"
                >
                  <UserCheck className="h-3.5 w-3.5 text-emerald-600" />
                  <span className="sm:hidden font-mono text-[11px]">{user.credits_remaining}</span>
                  <span className="hidden sm:inline">{user.name.split(" ")[0]}</span>
                </Link>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="hidden items-center gap-1.5 rounded-xl border border-[#E4E1D8] bg-[#FAF9F5] px-3 py-1.5 text-[12.5px] font-semibold text-[#111216] hover:border-[#111216] sm:inline-flex"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  Log In
                </Link>
                <Link
                  href="/register"
                  className="hidden items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[12.5px] font-semibold text-emerald-800 hover:bg-emerald-100 md:inline-flex"
                >
                  Start Free (25 Credits)
                </Link>
              </>
            )}

            <Link
              href="/workspace"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-[12px] font-semibold text-white shadow-sm transition-all hover:bg-emerald-700 sm:px-3.5 sm:text-[12.5px]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Find Leads</span>
              <ArrowRight className="hidden h-3.5 w-3.5 sm:inline" />
            </Link>
          </div>
        </div>

        {/* MOBILE NAVIGATION DRAWER */}
        {mobileMenuOpen ? (
          <div className="mx-auto mt-2 max-w-[1320px] rounded-2xl border border-[#E4E1D8] bg-white p-4 shadow-xl md:hidden">
            <nav className="grid grid-cols-2 gap-2">
              {navItems.map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-[13px] font-semibold ${
                      isActive
                        ? "bg-[#111216] text-white"
                        : "border border-[#E4E1D8] bg-[#FAF9F5] text-[#111216]"
                    }`}
                  >
                    <span>{item.label}</span>
                    {"badge" in item && typeof item.badge === "number" && item.badge > 0 ? (
                      <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 font-mono text-[10px] text-emerald-800">
                        {item.badge}
                      </span>
                    ) : null}
                  </Link>
                );
              })}
            </nav>

            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#ECE9E0] pt-3">
              {user ? (
                <Link
                  href="/account"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex w-full items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-[13px] font-semibold text-emerald-900"
                >
                  <span>
                    {user.name} · {user.plan_label}
                  </span>
                  <span className="font-mono font-bold">
                    {user.credits_remaining.toLocaleString()} credits
                  </span>
                </Link>
              ) : (
                <>
                  <Link
                    href="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex-1 rounded-xl border border-[#E4E1D8] bg-[#FAF9F5] py-2.5 text-center text-[13px] font-semibold text-[#111216]"
                  >
                    Log In
                  </Link>
                  <Link
                    href="/register"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex-1 rounded-xl bg-emerald-600 py-2.5 text-center text-[13px] font-bold text-white"
                  >
                    Start Free (25 Credits)
                  </Link>
                </>
              )}
            </div>
          </div>
        ) : null}
      </header>
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </>
  );
}

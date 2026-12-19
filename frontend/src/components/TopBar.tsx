"use client";

import Link from "next/link";
import { Logo } from "./Brand";
import { useEffect, useState } from "react";
import {
  BellRing,
  CreditCard,
  FolderKanban,
  LogIn,
  Menu,
  Radar,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import {
  fetchCurrentUser,
  getCachedUser,
} from "@/lib/api";
import type { UserAccount } from "@/lib/types";
import { CommandPalette } from "./CommandPalette";

interface TopBarProps {
  activeTab?: "home" | "workspace" | "runs" | "followups" | "features" | "watches" | "pricing" | "detail" | "info";
  runCount?: number;
}

export function TopBar({ activeTab = "home", runCount }: TopBarProps) {
  const [user, setUser] = useState<UserAccount | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    let mounted = true;
    const cached = getCachedUser();
    if (cached) setUser(cached);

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
    { id: "home", label: "Home", href: "/" },
    { id: "workspace", label: "Find leads", href: "/workspace", icon: Radar },
    { id: "runs", label: "Saved lists", href: "/runs", icon: FolderKanban, badge: runCount },
    { id: "followups", label: "Follow-ups", href: "/follow-ups", badge: user?.follow_ups_due ?? 0 },
    { id: "watches", label: "Lead Watch", href: "/watches", icon: BellRing, badge: user?.watch_new ?? 0 },
    { id: "pricing", label: "Pricing", href: "/pricing", icon: CreditCard },
  ] as const;

  return (
    <>
      <header className="sticky top-0 z-40 px-3 pt-2.5 sm:px-6 sm:pt-3 lg:px-8">
        <div className="mx-auto flex h-16 max-w-[1320px] items-center justify-between gap-2 rounded-2xl border border-[#E4E1D8] bg-white/95 px-2 min-[360px]:px-3 shadow-[0_10px_30px_-14px_rgba(17,18,22,0.12)] backdrop-blur-xl sm:px-5">
          <div className="flex min-w-0 items-center gap-2 min-[360px]:gap-2.5 sm:gap-3 lg:gap-6">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E4E1D8] bg-[#FAF9F5] text-[#111216] lg:hidden"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>

            <Link href="/" className="group flex shrink-0 items-center gap-2">
              <Logo className="h-7 w-7 shrink-0 transition-transform duration-200 group-hover:scale-105" />
              <span className="whitespace-nowrap text-[13px] font-bold tracking-[-0.02em] text-[#111216] min-[375px]:text-[15px]">
                Toolyconvert <span className="text-emerald-700">Leads</span>
              </span>
            </Link>

            <nav aria-label="Main" className="hidden items-center lg:flex xl:gap-0.5">
              {navItems.map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    className={`${item.id === "home" ? "hidden xl:inline-flex" : "inline-flex"} items-center gap-1.5 whitespace-nowrap rounded-xl px-2 py-2 text-[13.5px] font-medium transition-colors xl:px-3.5 ${
                      isActive
                        ? "bg-[#111216] text-white"
                        : "text-[#4B4F5C] hover:bg-[#F3F1EA] hover:text-[#111216]"
                    }`}
                  >
                    {item.label}
                    {"badge" in item && typeof item.badge === "number" && item.badge > 0 ? (
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[12px] ${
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

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label="Go to a page (Ctrl K)"
              title="Go to a page (Ctrl K)"
              className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#4B4F5C] transition-colors hover:bg-[#F3F1EA] hover:text-[#111216] xl:inline-flex"
            >
              <Search className="h-[18px] w-[18px]" />
            </button>

            {user ? (
              <Link
                href="/account"
                aria-label={`Your account, ${user.credits_remaining.toLocaleString()} credits left`}
                className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-full border border-[#DAD6CA] bg-white py-1 pl-3 pr-1 max-[359px]:pl-1 text-[13.5px] font-semibold text-[#111216] transition-colors hover:border-[#111216]"
              >
                <span className="hidden tabular-nums xl:inline">
                  {user.credits_remaining.toLocaleString()} <span className="font-medium text-[#4B4F5C]">credits</span>
                </span>
                <span className="tabular-nums max-[359px]:hidden xl:hidden">
                  {new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 0 }).format(user.credits_remaining)}
                </span>
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#06281E] text-[13px] font-bold uppercase text-emerald-100">
                  {user.name.trim().charAt(0) || "?"}
                </span>
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="inline-flex min-h-10 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#E4E1D8] bg-[#FAF9F5] px-3 py-1.5 text-[13px] font-semibold text-[#111216] hover:border-[#111216]"
                >
                  <LogIn className="h-3.5 w-3.5 max-[374px]:hidden" />
                  Log in
                </Link>
                <Link
                  href="/register"
                  className="hidden h-10 items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-[13px] font-semibold text-emerald-800 hover:bg-emerald-100 lg:inline-flex whitespace-nowrap"
                >
                  Sign up free
                </Link>
              </>
            )}

            <Link
              href="/workspace"
              className={`hidden ${activeTab === "workspace" ? "" : user ? "sm:inline-flex" : "sm:inline-flex lg:hidden xl:inline-flex"} shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-emerald-700 px-4 text-[13.5px] font-semibold text-white transition-colors hover:bg-emerald-800 h-10`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>New search</span>
            </Link>
          </div>
        </div>

        {/* MOBILE NAVIGATION DRAWER */}
        {mobileMenuOpen ? (
          <div className="mx-auto mt-2 max-w-[1320px] rounded-2xl border border-[#E4E1D8] bg-white p-4 shadow-xl lg:hidden">
            <nav className="grid grid-cols-2 gap-2">
              {[...navItems, { id: "features", label: "Features", href: "/features" } as const, { id: "info", label: "Help", href: "/help" } as const].map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center justify-between min-h-12 rounded-xl px-3.5 py-2.5 text-[15px] font-semibold ${
                      isActive
                        ? "bg-[#111216] text-white"
                        : "border border-[#E4E1D8] bg-[#FAF9F5] text-[#111216]"
                    }`}
                  >
                    <span>{item.label}</span>
                    {"badge" in item && typeof item.badge === "number" && item.badge > 0 ? (
                      <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[12px] text-emerald-800">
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
                  className="flex w-full items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-[15px] font-semibold text-emerald-900"
                >
                  <span>
                    {user.name}, {user.plan_label}
                  </span>
                  <span className="font-bold">
                    {user.credits_remaining.toLocaleString()} credits
                  </span>
                </Link>
              ) : (
                <>
                  <Link
                    href="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex-1 rounded-xl border border-[#E4E1D8] bg-[#FAF9F5] py-3 text-center text-[15px] font-semibold text-[#111216]"
                  >
                    Log in
                  </Link>
                  <Link
                    href="/register"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex-1 rounded-xl bg-emerald-700 py-3 text-center text-[15px] font-bold text-white"
                  >
                    Sign up free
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

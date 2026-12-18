"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpDown,
  Columns3,
  Download,
  FileSpreadsheet,
  Globe,
  Lock,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Search,
  Sparkles,
  Table2,
  X,
  Zap,
} from "lucide-react";
import {
  bulkUpdateLeadStatus,
  fetchCurrentUser,
  fetchRunDetail,
  getCachedUser,
  getExportUrl,
  patchLead,
} from "@/lib/api";
import { runTitle } from "@/lib/searchOptions";
import type { CrawlRunDetail, LeadRecord, LeadStatus, UserAccount } from "@/lib/types";
import { LeadMapCanvas } from "./LeadMapCanvas";
import { OutreachStudio } from "./OutreachStudio";
import { UpgradeModal } from "./UpgradeModal";

interface LeadSheetWorkspaceProps {
  initialRun: CrawlRunDetail;
}

type FilterMode = "all" | "has_email" | "whatsapp" | "no_website" | "hot" | "contacted";
type SortField = "score" | "name";
type ViewMode = "table" | "kanban" | "map";

const STATUS_STYLE: Record<LeadStatus, string> = {
  new: "bg-[#F3F1EA] text-[#111216] border border-[#E4E1D8]",
  qualified: "bg-blue-50 text-blue-800 border border-blue-200",
  contacted: "bg-amber-50 text-amber-800 border border-amber-200",
  replied: "bg-emerald-100 text-emerald-800 border border-emerald-200",
  archived: "bg-gray-100 text-gray-500 border border-gray-200",
};

const KANBAN_COLUMNS: { status: LeadStatus; title: string; dot: string }[] = [
  { status: "new", title: "New Leads", dot: "bg-slate-400" },
  { status: "qualified", title: "Qualified", dot: "bg-blue-600" },
  { status: "contacted", title: "Contacted", dot: "bg-amber-500" },
  { status: "replied", title: "Replied / Interested", dot: "bg-emerald-700" },
];

export function LeadSheetWorkspace({ initialRun }: LeadSheetWorkspaceProps) {
  const [run, setRun] = useState<CrawlRunDetail>(initialRun);
  const [search, setSearch] = useState("");
  const [filterMode, setFilterMode] = useState<FilterMode>("all");
  const [sortBy, setSortBy] = useState<SortField>("score");
  const [viewMode, setViewMode] = useState<ViewMode>("table");
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [user, setUser] = useState<UserAccount | null>(null);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [upgradeReason, setUpgradeReason] = useState<string | undefined>(undefined);

  useEffect(() => {
    setRun(initialRun);
  }, [initialRun]);

  useEffect(() => {
    const cached = getCachedUser();
    if (cached) setUser(cached);
    fetchCurrentUser().then((u) => {
      if (u) setUser(u);
    });
    function onAuthChanged(e: Event) {
      const custom = e as CustomEvent<UserAccount | null>;
      setUser(custom.detail ?? getCachedUser());
      fetchRunDetail(initialRun.id)
        .then((fresh) => setRun(fresh))
        .catch(() => {});
    }
    window.addEventListener("vantage_auth_changed", onAuthChanged);
    return () => window.removeEventListener("vantage_auth_changed", onAuthChanged);
  }, [initialRun.id]);

  function openUpgrade(reason?: string) {
    setUpgradeReason(reason);
    setUpgradeOpen(true);
  }

  const selectedLead = useMemo(
    () => run.leads.find((l) => l.id === selectedLeadId) || null,
    [run.leads, selectedLeadId]
  );

  const metrics = useMemo(() => {
    const total = run.leads.length;
    const withEmail = run.leads.filter((l) => Boolean(l.email)).length;
    const withPhone = run.leads.filter((l) => Boolean(l.phone)).length;
    const withWa = run.leads.filter((l) => Boolean(l.whatsapp_number)).length;
    const contacted = run.leads.filter(
      (l) => l.status === "contacted" || l.status === "replied"
    ).length;
    const avgScore =
      total > 0
        ? Math.round(run.leads.reduce((acc, l) => acc + l.lead_score, 0) / total)
        : 0;
    return { total, withEmail, withPhone, withWa, contacted, avgScore };
  }, [run.leads]);

  const filteredLeads = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = run.leads.filter((lead) => {
      if (filterMode === "has_email" && !lead.email) return false;
      if (filterMode === "whatsapp" && !lead.whatsapp_number) return false;
      if (filterMode === "no_website" && lead.website) return false;
      if (filterMode === "hot" && lead.lead_score < 75) return false;
      if (
        filterMode === "contacted" &&
        lead.status !== "contacted" &&
        lead.status !== "replied"
      ) {
        return false;
      }
      if (!q) return true;
      return (
        lead.business_name.toLowerCase().includes(q) ||
        lead.email.toLowerCase().includes(q) ||
        lead.phone.toLowerCase().includes(q) ||
        lead.address.toLowerCase().includes(q) ||
        lead.contact_name.toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === "name") {
        return a.business_name.localeCompare(b.business_name);
      }
      return b.lead_score - a.lead_score;
    });
  }, [run.leads, search, filterMode, sortBy]);

  function handleLeadUpdated(updated: LeadRecord) {
    setRun((prev) => ({
      ...prev,
      leads: prev.leads.map((l) => (l.id === updated.id ? updated : l)),
    }));
  }

  async function handleQuickStatus(leadId: string, nextStatus: LeadStatus) {
    const updated = await patchLead(leadId, { status: nextStatus });
    handleLeadUpdated(updated);
  }

  function toggleRowCheck(leadId: string) {
    setCheckedIds((prev) =>
      prev.includes(leadId) ? prev.filter((id) => id !== leadId) : [...prev, leadId]
    );
  }

  function toggleSelectAll() {
    const filteredIds = filteredLeads.map((l) => l.id);
    const allSelected =
      filteredIds.length > 0 && filteredIds.every((id) => checkedIds.includes(id));
    if (allSelected) {
      setCheckedIds((prev) => prev.filter((id) => !filteredIds.includes(id)));
    } else {
      setCheckedIds(Array.from(new Set([...checkedIds, ...filteredIds])));
    }
  }

  async function handleBulkStatus(status: LeadStatus) {
    if (checkedIds.length === 0) return;
    setBulkBusy(true);
    try {
      await bulkUpdateLeadStatus(checkedIds, status);
      const idSet = new Set(checkedIds);
      setRun((prev) => ({
        ...prev,
        leads: prev.leads.map((l) => (idSet.has(l.id) ? { ...l, status } : l)),
      }));
      setCheckedIds([]);
    } finally {
      setBulkBusy(false);
    }
  }

  function handleNextUncontacted() {
    const next = filteredLeads.find(
      (l) => l.id !== selectedLeadId && (l.status === "new" || l.status === "qualified")
    );
    if (next) {
      setSelectedLeadId(next.id);
    }
  }

  const allFilteredChecked =
    filteredLeads.length > 0 &&
    filteredLeads.every((l) => checkedIds.includes(l.id));

  return (
    <div className="mx-auto max-w-[1320px] px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E4E1D8] pb-5">
        <div>
          <Link
            href="/runs"
            className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#4B4F5C] hover:text-[#111216]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Saved lists
          </Link>
          <h1 className="mt-1.5 text-[24px] font-extrabold tracking-[-0.02em] text-[#111216] sm:text-[30px]">
            {runTitle(run)} in {run.city}, {run.country}
          </h1>
          <p className="mt-1 text-[14px] text-[#4B4F5C]">
            Offer: <span className="font-semibold text-[#111216]">{run.pitch_goal}</span>
            {run.resolved_location ? (
              <span className="block text-[13px] text-[#5F6472]">
                {run.resolved_location}
              </span>
            ) : null}
          </p>
        </div>

        <div className={`flex flex-wrap items-center gap-2.5 ${run.leads.length ? "" : "hidden"}`}>
          <a
            href={getExportUrl(run.id, "csv")}
            download
            className="inline-flex items-center gap-2 rounded-xl border border-[#E4E1D8] bg-white px-3.5 py-2 text-[14px] font-semibold text-[#111216] transition-colors hover:border-[#111216]"
          >
            <Download className="h-4 w-4 text-[#4B4F5C]" />
            Download CSV
          </a>
          {run.viewer_can_export_xlsx ? (
            <a
              href={getExportUrl(run.id, "xlsx")}
              download
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-[14px] font-bold text-white shadow-sm transition-colors hover:bg-emerald-800"
            >
              <FileSpreadsheet className="h-4 w-4" />
              Download Excel
            </a>
          ) : (
            <button
              type="button"
              onClick={() =>
                openUpgrade("Excel (.xlsx) export is included with any credit pack.")
              }
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-[14px] font-bold text-white shadow-sm transition-colors hover:bg-emerald-800"
            >
              <Lock className="h-3.5 w-3.5" />
              Download Excel
            </button>
          )}
        </div>
      </div>

      {(run.locked_count ?? 0) > 0 ? (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4 shadow-xs">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-700 text-white">
              <Lock className="h-4 w-4" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[14.5px] font-bold text-[#111216]">
                  Showing {run.unlocked_count ?? run.leads.length - (run.locked_count ?? 0)} in full.{" "}
                  <span className="text-emerald-700">{run.locked_count} more found.</span>
                </span>
                <span className="rounded-full border border-emerald-200 bg-white px-2 py-0.5 text-[12px] font-semibold text-emerald-800">
                  {run.viewer_plan_label || "Free Preview"}
                </span>
              </div>
              <p className="mt-0.5 text-[13px] text-[#4B4F5C]">
                A credit pack shows the rest, including their phones and emails, and adds the Excel file.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              openUpgrade(`Unlock all ${run.locked_count} more leads in ${run.city}.`)
            }
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#111216] px-4 py-2.5 text-[14px] font-bold text-white shadow-sm transition-colors hover:bg-emerald-700"
          >
            <Zap className="h-3.5 w-3.5 text-emerald-400" />
            Show all {run.leads.length}
          </button>
        </div>
      ) : null}

      {run.leads.length > 0 ? (
        <>
      <div className="mt-5 grid grid-cols-3 gap-px overflow-hidden rounded-2xl border border-[#E4E1D8] bg-[#E4E1D8] sm:grid-cols-5">
        {[
          { label: "Businesses", val: metrics.total, accent: "text-[#111216]" },
          { label: "With email", val: metrics.withEmail, accent: "text-[#111216]" },
          { label: "With phone", val: metrics.withPhone, accent: "text-[#111216]" },
          { label: "On WhatsApp", val: metrics.withWa, accent: "text-emerald-700" },
          { label: "Contacted", val: metrics.contacted, accent: "text-[#111216]" },
        ].map((kpi) => (
          <div key={kpi.label} className="bg-white px-3.5 py-3 max-sm:last:col-span-2">
            <span className="block text-[12px] font-medium text-[#5F6472]">
              {kpi.label}
            </span>
            <span className={`mt-1 block text-[22px] font-bold tabular-nums ${kpi.accent}`}>
              {kpi.val}
            </span>
          </div>
        ))}
      </div>

      {/* Filter, Search, and 3-View Switcher Toolbar */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-t-2xl border border-b-0 border-[#E4E1D8] bg-white px-4 py-3">
        <div className="flex w-full flex-wrap items-center gap-2 lg:w-auto">
          <div className="relative w-full sm:w-56">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#5F6472]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search this list"
              className="w-full rounded-lg border border-[#E4E1D8] bg-[#FAF9F5] py-1.5 pl-8 pr-3 text-[13px] text-[#111216] outline-none focus:border-emerald-600 focus:bg-white"
            />
          </div>

          <div className="-mx-4 flex items-center gap-1.5 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
            {(
              [
                ["all", "All"],
                ["hot", "Best matches"],
                ["has_email", "With email"],
                ["whatsapp", "On WhatsApp"],
                ["no_website", "No website"],
                ["contacted", "Contacted"],
              ] as [FilterMode, string][]
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => setFilterMode(mode)}
                aria-pressed={filterMode === mode}
                className={`shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-[14px] font-medium transition-colors ${
                  filterMode === mode
                    ? "bg-[#111216] text-white font-semibold"
                    : "bg-[#FAF9F5] text-[#4B4F5C] hover:text-[#111216]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border border-[#E4E1D8] bg-[#FAF9F5] p-0.5">
            {(
              [
                ["table", "Table", Table2],
                ["kanban", "Board", Columns3],
                ["map", "Map", MapPin],
              ] as const
            ).map(([mode, label, Icon]) => {
              const active = viewMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setViewMode(mode)}
                  className={`relative inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[13px] font-semibold transition-colors ${
                    active ? "text-white" : "text-[#4B4F5C] hover:text-[#111216]"
                  }`}
                >
                  {active ? (
                    <motion.span
                      layoutId="sheetViewPill"
                      className="absolute inset-0 rounded-md bg-emerald-700"
                      transition={{ type: "spring", stiffness: 400, damping: 32 }}
                    />
                  ) : null}
                  <Icon className="relative z-10 h-3.5 w-3.5" />
                  <span className="relative z-10">{label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setSortBy((prev) => (prev === "score" ? "name" : "score"))}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E1D8] bg-[#FAF9F5] px-2.5 py-1 text-[13px] font-medium text-[#111216] hover:border-[#111216]"
          >
            <ArrowUpDown className="h-3.5 w-3.5" />
            {sortBy === "score" ? "Best first" : "A to Z"}
          </button>
        </div>
      </div>
        </>
      ) : null}

      {checkedIds.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border border-b-0 border-emerald-200 bg-emerald-50 px-4 py-2.5 text-[13px]">
          <div className="flex items-center gap-2 font-semibold text-emerald-900">
            <span>{checkedIds.length} selected</span>
            <button
              type="button"
              onClick={() => setCheckedIds([])}
              className="text-[12px] font-medium text-emerald-700 underline"
            >
              Clear
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => handleBulkStatus("qualified")}
              className="rounded-lg border border-blue-200 bg-white px-2.5 py-1 font-semibold text-blue-800 hover:bg-blue-50"
            >
              Mark qualified
            </button>
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => handleBulkStatus("contacted")}
              className="rounded-lg border border-amber-200 bg-white px-2.5 py-1 font-semibold text-amber-800 hover:bg-amber-50"
            >
              Mark contacted
            </button>
            <a
              href={getExportUrl(run.id, "csv", checkedIds)}
              download
              className="inline-flex items-center gap-1 rounded-lg border border-[#E4E1D8] bg-white px-2.5 py-1 font-semibold text-[#111216] hover:border-[#111216]"
            >
              <Download className="h-3 w-3" /> CSV
            </a>
            <a
              href={getExportUrl(run.id, "xlsx", checkedIds)}
              download
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1 font-semibold text-white hover:bg-emerald-800"
            >
              <FileSpreadsheet className="h-3 w-3" /> Excel
            </a>
          </div>
        </div>
      ) : null}

      {viewMode === "map" ? (
        <LeadMapCanvas
          leads={filteredLeads}
          selectedLeadId={selectedLeadId}
          onSelectLead={(id) => setSelectedLeadId(id)}
        />
      ) : viewMode === "kanban" ? (
        <div className="grid grid-cols-1 gap-4 rounded-b-2xl border border-[#E4E1D8] bg-[#FAF9F5] p-4 md:grid-cols-2 lg:grid-cols-4">
          {KANBAN_COLUMNS.map((col) => {
            const colLeads = filteredLeads.filter((l) => l.status === col.status);
            return (
              <div
                key={col.status}
                className="flex flex-col rounded-xl border border-[#E4E1D8] bg-white p-3"
              >
                <div className="mb-3 flex items-center justify-between border-b border-[#ECE9E0] pb-2.5">
                  <span className="flex items-center gap-2 text-[14px] font-bold text-[#111216]">
                    <span className={`h-2 w-2 rounded-full ${col.dot}`} />
                    {col.title}
                  </span>
                  <span className="rounded-full bg-[#FAF9F5] px-2 py-0.5 text-[12px] font-semibold text-[#4B4F5C]">
                    {colLeads.length}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {colLeads.length === 0 ? (
                    <p className="py-8 text-center text-[13px] text-[#5F6472]">
                      No leads in this stage
                    </p>
                  ) : (
                    colLeads.map((lead) => (
                      <div
                        key={lead.id}
                        onClick={() =>
                          lead.locked
                            ? openUpgrade(`Unlock "${lead.area || lead.city}" prospect & all ${run.locked_count} blurred leads.`)
                            : setSelectedLeadId(lead.id)
                        }
                        className={`cursor-pointer rounded-xl border p-3 transition-all ${
                          lead.locked
                            ? "border-dashed border-emerald-300/80 bg-[#FAF9F5]/80 hover:border-emerald-600"
                            : "border-[#E4E1D8] bg-[#FAF9F5] hover:border-emerald-600 hover:bg-white"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`truncate text-[14px] font-bold text-[#111216] ${
                              lead.locked ? "select-none blur-[4px]" : ""
                            }`}
                          >
                            {lead.business_name}
                          </span>
                          <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[12px] font-bold text-emerald-800">
                            {lead.lead_score}
                          </span>
                        </div>
                        <p className="mt-1 truncate text-[12px] text-[#4B4F5C]">
                          {lead.area || lead.city}
                          {lead.email ? (
                            <span className={lead.locked ? "ml-1 select-none blur-[4px]" : ""}>
                              {`, ${lead.email}`}
                            </span>
                          ) : ""}
                        </p>
                        <div
                          className="mt-2.5 flex items-center justify-between gap-1 border-t border-[#ECE9E0] pt-2"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center gap-1">
                            {(lead.has_whatsapp || lead.whatsapp_number) ? (
                              <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[12px] font-semibold text-emerald-800">
                                WhatsApp
                              </span>
                            ) : null}
                            {(lead.has_email || lead.email) ? (
                              <span className="rounded bg-blue-100 px-1.5 py-0.5 text-[12px] font-semibold text-blue-800">
                                Email
                              </span>
                            ) : null}
                          </div>
                          {lead.locked ? (
                            <button
                              type="button"
                              onClick={() => openUpgrade()}
                              className="inline-flex items-center gap-1 rounded bg-[#111216] px-2 py-0.5 text-[12px] font-bold text-white"
                            >
                              <Lock className="h-2.5 w-2.5" /> Unlock
                            </button>
                          ) : (
                            <select
                              value={lead.status}
                              onChange={(e) =>
                                handleQuickStatus(lead.id, e.target.value as LeadStatus)
                              }
                              aria-label={`Move ${lead.business_name}`}
                              className="rounded border border-[#E4E1D8] bg-white px-1.5 py-0.5 text-[12px] font-medium text-[#111216]"
                            >
                              <option value="new">New</option>
                              <option value="qualified">Qualified</option>
                              <option value="contacted">Contacted</option>
                              <option value="replied">Replied</option>
                              <option value="archived">Archived</option>
                            </select>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className={`border border-[#E4E1D8] bg-white ${run.leads.length ? "rounded-b-2xl" : "mt-6 rounded-2xl"}`}>
          {filteredLeads.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <p className="text-[15px] font-semibold text-[#111216]">
                {run.leads.length === 0 ? "No businesses found" : "Nothing matches this filter"}
              </p>
              <p className="mt-1 text-[14px] text-[#4B4F5C]">
                {run.leads.length === 0
                  ? "No credits were used. Try a wider area or a more common business type."
                  : "Clear the search box or choose All."}
              </p>
              {run.leads.length === 0 ? (
                <Link
                  href={`/workspace?${new URLSearchParams({
                    ...(run.custom_keyword ? { q: run.custom_keyword } : { category: run.category }),
                    city: run.city,
                    country: run.country,
                    radius: "20",
                  })}`}
                  className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-emerald-700 px-5 text-[14px] font-bold text-white hover:bg-emerald-800"
                >
                  Search a wider area
                </Link>
              ) : null}
            </div>
          ) : (
            <>
              {/* MOBILE CARD LIST (< md) */}
              <div className="grid grid-cols-1 gap-3 p-3 md:grid-cols-2 lg:hidden">
                {filteredLeads.map((lead) => {
                  const locked = Boolean(lead.locked);
                  return (
                    <div
                      key={lead.id}
                      onClick={() =>
                        locked
                          ? openUpgrade(
                              `Unlock this ${lead.sub_category || lead.category} match in ${lead.area || lead.city} (Score ${lead.lead_score}) and all ${run.locked_count || "remaining"} blurred leads.`
                            )
                          : setSelectedLeadId(lead.id)
                      }
                      className={`rounded-2xl border p-4 transition-colors ${
                        locked
                          ? "border-dashed border-emerald-300/80 bg-[#FAF9F5]/80"
                          : "border-[#E4E1D8] bg-white"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div
                            className={`truncate text-[15px] font-bold text-[#111216] ${
                              locked ? "select-none blur-[5px]" : ""
                            }`}
                          >
                            {lead.business_name}
                          </div>
                          <div className="mt-0.5 text-[13px] text-[#4B4F5C]">
                            {lead.sub_category ? `${lead.sub_category}, ` : ""}
                            {lead.area || lead.city}
                          </div>
                        </div>
                        <span
                          className={`shrink-0 rounded px-2 py-0.5 text-[12px] font-bold ${
                            lead.lead_score >= 75
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {lead.lead_score}
                        </span>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-2 text-[12px]">
                        {lead.phone ? (
                          <span
                            className={`inline-flex items-center gap-1 rounded-md bg-[#FAF9F5] px-2 py-1 text-[#111216] ${
                              locked ? "select-none blur-[4.5px]" : ""
                            }`}
                          >
                            <Phone className="h-3 w-3 text-[#5F6472]" />
                            {lead.phone}
                          </span>
                        ) : null}
                        {(lead.email || lead.has_email) ? (
                          <span
                            className={`inline-flex items-center gap-1 rounded-md bg-blue-50 px-2 py-1 text-blue-700 ${
                              locked ? "select-none blur-[4.5px]" : ""
                            }`}
                          >
                            <Mail className="h-3 w-3" />
                            {lead.email || "email@business.com"}
                          </span>
                        ) : null}
                      </div>

                      <div
                        className="mt-3 flex items-center justify-between gap-2 border-t border-[#ECE9E0] pt-3"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {locked ? (
                          <>
                            <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-emerald-800">
                              <Lock className="h-3.5 w-3.5" />
                              Hidden on the free plan
                            </span>
                            <button
                              type="button"
                              onClick={() => openUpgrade()}
                              className="inline-flex items-center gap-1 rounded-xl bg-[#111216] px-3 py-1.5 text-[13px] font-bold text-white"
                            >
                              <Lock className="h-3 w-3 text-emerald-400" />
                              Show
                            </button>
                          </>
                        ) : (
                          <>
                            <select
                              value={lead.status}
                              onChange={(e) =>
                                handleQuickStatus(lead.id, e.target.value as LeadStatus)
                              }
                              aria-label={`Status for ${lead.business_name}`}
                              className={`rounded-lg px-2.5 py-1.5 text-[12px] font-semibold outline-none ${
                                STATUS_STYLE[lead.status]
                              }`}
                            >
                              <option value="new">New</option>
                              <option value="qualified">Qualified</option>
                              <option value="contacted">Contacted</option>
                              <option value="replied">Replied</option>
                              <option value="archived">Archived</option>
                            </select>
                            <button
                              type="button"
                              onClick={() => setSelectedLeadId(lead.id)}
                              className="inline-flex items-center gap-1 rounded-xl bg-emerald-700 px-3 py-1.5 text-[13px] font-bold text-white"
                            >
                              <Sparkles className="h-3.5 w-3.5" />
                              Write
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* DESKTOP SPREADSHEET TABLE (>= md) */}
              <div className="hidden overflow-x-auto lg:block">
                <table className="w-full min-w-[1000px] border-collapse text-left">
              <thead className="sticky top-0 z-10 bg-[#FAF9F5]">
                <tr className="border-b border-[#E4E1D8] text-[12px] text-[#5F6472]">
                  <th className="w-10 px-4 py-3">
                    <input
                      type="checkbox"
                      checked={allFilteredChecked}
                      onChange={toggleSelectAll}
                      aria-label="Select all visible leads"
                      className="h-4 w-4 rounded accent-emerald-600"
                    />
                  </th>
                  <th className="px-3 py-3 font-semibold">Business</th>
                  <th className="px-4 py-3 font-semibold">Owner</th>
                  <th className="px-4 py-3 font-semibold">Phone</th>
                  <th className="px-4 py-3 font-semibold">Email and website</th>
                  <th className="px-4 py-3 font-semibold">What to say</th>
                  <th className="px-4 py-3 font-semibold text-center">Score</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Message</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECE9E0] text-[14px]">
                {filteredLeads.map((lead) => {
                  const locked = Boolean(lead.locked);
                  return (
                  <tr
                    key={lead.id}
                    onClick={() =>
                      locked
                        ? openUpgrade(
                            `Unlock this ${lead.sub_category || lead.category} match in ${lead.area || lead.city} (Score ${lead.lead_score}) and all ${run.locked_count || "remaining"} blurred leads.`
                          )
                        : setSelectedLeadId(lead.id)
                    }
                    className={`cursor-pointer transition-colors ${
                      locked
                        ? "bg-[#FAF9F5]/65 hover:bg-emerald-50/40"
                        : selectedLeadId === lead.id
                        ? "bg-emerald-50/70"
                        : "hover:bg-[#FAF9F5]"
                    }`}
                  >
                    <td
                      className="px-4 py-3.5 align-top"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        type="checkbox"
                        disabled={locked}
                        checked={!locked && checkedIds.includes(lead.id)}
                        onChange={() => !locked && toggleRowCheck(lead.id)}
                        aria-label={`Select ${lead.business_name}`}
                        className="mt-0.5 h-4 w-4 rounded accent-emerald-600 disabled:opacity-35"
                      />
                    </td>

                    <td className="px-3 py-3.5 align-top">
                      <div
                        className={`font-semibold text-[#111216] ${
                          locked ? "select-none blur-[5px]" : ""
                        }`}
                      >
                        {lead.business_name}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[12px] text-[#4B4F5C]">
                        <span>
                          {lead.sub_category ? `${lead.sub_category}, ` : ""}
                          {lead.area || lead.city}
                        </span>
                        {locked && lead.signals?.[0] ? (
                          <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[12px] font-medium text-amber-800">
                            {lead.signals[0]}
                          </span>
                        ) : null}
                      </div>
                    </td>

                    <td className="px-4 py-3.5 align-top">
                      {locked ? (
                        <span className="select-none text-[13px] text-[#5F6472] blur-[4px]">
                          Hidden contact
                        </span>
                      ) : lead.contact_name ? (
                        <span className="font-medium text-[#111216]">{lead.contact_name}</span>
                      ) : (
                        <span className="text-[13px] text-[#5F6472]">Not listed</span>
                      )}
                    </td>

                    <td className="px-4 py-3.5 align-top text-[13px]">
                      {lead.phone ? (
                        <div className="flex flex-col gap-1">
                          <span
                            className={`inline-flex items-center gap-1 whitespace-nowrap text-[#111216] ${
                              locked ? "select-none blur-[5px]" : ""
                            }`}
                          >
                            <Phone className="h-3 w-3 text-[#5F6472]" />
                            {lead.phone}
                          </span>
                          {(lead.has_whatsapp || lead.whatsapp_number) ? (
                            <span className="inline-flex w-fit items-center gap-1 rounded bg-emerald-100 px-1.5 py-0.5 text-[12px] font-semibold text-emerald-800">
                              <MessageCircle className="h-2.5 w-2.5" />
                              WhatsApp
                            </span>
                          ) : null}
                        </div>
                      ) : (
                        <span className="text-[#5F6472]">—</span>
                      )}
                    </td>

                    <td className="px-4 py-3.5 align-top">
                      <div className="flex flex-col gap-1">
                        {lead.email || lead.has_email ? (
                          <span
                            className={`inline-flex items-center gap-1.5 text-[13px] text-blue-700 ${
                              locked ? "select-none blur-[5px]" : ""
                            }`}
                          >
                            <Mail className="h-3 w-3 shrink-0" />
                            {lead.email || "email@business.com"}
                          </span>
                        ) : (
                          <span className="text-[13px] text-[#5F6472]">No email found</span>
                        )}
                        {lead.website ? (
                          <span
                            className={`inline-flex items-center gap-1 text-[12px] text-[#4B4F5C] ${
                              locked ? "select-none blur-[5px]" : ""
                            }`}
                          >
                            <Globe className="h-3 w-3 shrink-0" />
                            {lead.website.replace(/^https?:\/\/(www\.)?/, "").slice(0, 26)}
                          </span>
                        ) : (
                          <span className="inline-flex w-fit items-center gap-1 rounded bg-amber-100 px-1.5 py-0.5 text-[12px] font-medium text-amber-800">
                            No website
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="max-w-[260px] px-4 py-3.5 align-top">
                      <p
                        className={`line-clamp-2 text-[13px] leading-snug text-[#4B4F5C] ${
                          locked ? "select-none blur-[4.5px]" : ""
                        }`}
                      >
                        {lead.approach_strategy}
                      </p>
                    </td>

                    <td className="px-4 py-3.5 align-top text-center">
                      <span
                        className={`inline-flex items-center justify-center rounded px-2 py-0.5 text-[12px] font-semibold tabular-nums ${
                          lead.lead_score >= 75
                            ? "bg-emerald-100 text-emerald-800"
                            : lead.lead_score >= 55
                            ? "bg-amber-100 text-amber-800"
                            : "bg-[#F3F1EA] text-[#4B4F5C]"
                        }`}
                      >
                        {lead.lead_score}
                      </span>
                    </td>

                    <td
                      className="px-4 py-3.5 align-top"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {locked ? (
                        <span className="inline-flex items-center gap-1 rounded-md border border-dashed border-emerald-300 bg-emerald-50 px-2 py-1 text-[12px] font-semibold text-emerald-800">
                          <Lock className="h-3 w-3" />
                          Hidden
                        </span>
                      ) : (
                        <select
                          value={lead.status}
                          onChange={(e) =>
                            handleQuickStatus(lead.id, e.target.value as LeadStatus)
                          }
                          aria-label={`Status for ${lead.business_name}`}
                          className={`rounded-md px-2 py-1 text-[12px] font-semibold outline-none ${
                            STATUS_STYLE[lead.status]
                          }`}
                        >
                          <option value="new">New</option>
                          <option value="qualified">Qualified</option>
                          <option value="contacted">Contacted</option>
                          <option value="replied">Replied</option>
                          <option value="archived">Archived</option>
                        </select>
                      )}
                    </td>

                    <td className="px-4 py-3.5 align-top text-right">
                      {locked ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openUpgrade();
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#111216] px-2.5 py-1.5 text-[13px] font-bold text-white hover:bg-emerald-700"
                        >
                          <Lock className="h-3 w-3 text-emerald-400" />
                          Show
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedLeadId(lead.id);
                          }}
                          className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#E4E1D8] bg-[#FAF9F5] px-2.5 py-1.5 text-[13px] font-semibold text-[#111216] hover:border-emerald-600 hover:text-emerald-700"
                        >
                          <Sparkles className="h-3 w-3" />
                          Write
                        </button>
                      )}
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
              </div>
            </>
          )}
        </div>
      )}

      {selectedLead ? (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-[#111216]/35 backdrop-blur-[2px]"
          onClick={() => setSelectedLeadId(null)}
        >
          <div
            className="h-full w-full max-w-[700px] overflow-y-auto border-l border-[#E4E1D8] bg-[#FAF9F5] px-4 pb-8 shadow-2xl sm:px-6"
            role="dialog"
            aria-modal="true"
            aria-label={selectedLead.business_name}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 -mx-4 mb-4 flex items-center justify-between gap-2 border-b border-[#E4E1D8] bg-[#FAF9F5] px-4 py-3 sm:-mx-6 sm:px-6">
              <span className="min-w-0 truncate text-[14px] font-semibold text-[#111216]">
                {selectedLead.business_name}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleNextUncontacted}
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[13px] font-semibold text-emerald-800 hover:bg-emerald-100"
                >
                  Next
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedLeadId(null)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E4E1D8] bg-white px-2.5 py-1 text-[13px] font-medium text-[#111216] hover:border-[#111216]"
                >
                  <X className="h-3.5 w-3.5" />
                  Close
                </button>
              </div>
            </div>
            <OutreachStudio
              lead={selectedLead}
              onLeadUpdated={handleLeadUpdated}
              showFullPageLink
            />
          </div>
        </div>
      ) : null}

      <UpgradeModal
        open={upgradeOpen}
        onClose={() => setUpgradeOpen(false)}
        lockedCount={run.locked_count ?? 0}
        reason={upgradeReason}
        user={user}
        onUpgraded={(nextUser) => {
          setUser(nextUser);
          fetchRunDetail(run.id)
            .then((fresh) => setRun(fresh))
            .catch(() => {});
        }}
      />
    </div>
  );
}

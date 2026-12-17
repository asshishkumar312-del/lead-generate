"use client";

import { useMemo, useState } from "react";
import { Mail, MapPin, MessageCircle, Phone, Sparkles } from "lucide-react";
import type { LeadRecord } from "@/lib/types";

interface LeadMapCanvasProps {
  leads: LeadRecord[];
  selectedLeadId: string | null;
  onSelectLead: (leadId: string) => void;
}

export function LeadMapCanvas({
  leads,
  selectedLeadId,
  onSelectLead,
}: LeadMapCanvasProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const geoLeads = useMemo(
    () => leads.filter((l) => typeof l.lat === "number" && typeof l.lon === "number"),
    [leads]
  );

  const bounds = useMemo(() => {
    if (geoLeads.length === 0) return null;
    let minLat = Infinity;
    let maxLat = -Infinity;
    let minLon = Infinity;
    let maxLon = -Infinity;
    for (const l of geoLeads) {
      const lat = l.lat as number;
      const lon = l.lon as number;
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
      if (lon < minLon) minLon = lon;
      if (lon > maxLon) maxLon = lon;
    }
    const latSpan = Math.max(maxLat - minLat, 0.01);
    const lonSpan = Math.max(maxLon - minLon, 0.01);
    return { minLat, maxLat, minLon, maxLon, latSpan, lonSpan };
  }, [geoLeads]);

  const activePreview = useMemo(() => {
    const id = hoveredId || selectedLeadId || geoLeads[0]?.id;
    return geoLeads.find((l) => l.id === id) || null;
  }, [hoveredId, selectedLeadId, geoLeads]);

  if (!bounds || geoLeads.length === 0) {
    return (
      <div className="paper-card rounded-b-2xl p-12 text-center">
        <MapPin className="mx-auto h-6 w-6 text-[#7C8190]" />
        <p className="mt-2 text-[14px] font-semibold text-[#111216]">
          No coordinate pins available for the current filter.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 rounded-b-2xl border border-[#E4E1D8] bg-white p-4 lg:grid-cols-12">
      {/* Interactive Light Coordinate Canvas */}
      <div className="relative min-h-[460px] overflow-hidden rounded-2xl border border-[#E4E1D8] bg-[#FAF9F5] light-grid lg:col-span-8">
        <div className="absolute left-4 top-4 z-10 flex flex-wrap items-center gap-2 rounded-xl border border-[#E4E1D8] bg-white/95 px-3 py-1.5 font-mono text-[11px] text-[#4B4F5C] shadow-xs">
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" /> Score 75+
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Score 55–74
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-slate-400" /> &lt;55
          </span>
          <span className="text-[#D5D1C5]">·</span>
          <span>{geoLeads.length} plotted businesses</span>
        </div>

        {/* Concentric subtle distance rings */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="h-64 w-64 rounded-full border border-emerald-500/15" />
          <div className="absolute h-[420px] w-[420px] rounded-full border border-emerald-500/10" />
        </div>

        {geoLeads.map((lead) => {
          const xPct =
            10 + (((lead.lon as number) - bounds.minLon) / bounds.lonSpan) * 80;
          const yPct =
            88 - (((lead.lat as number) - bounds.minLat) / bounds.latSpan) * 76;
          const isSelected = lead.id === selectedLeadId || lead.id === hoveredId;
          const pinColor =
            lead.lead_score >= 75
              ? "bg-emerald-600 border-white text-white"
              : lead.lead_score >= 55
              ? "bg-amber-500 border-white text-white"
              : "bg-slate-600 border-white text-white";

          return (
            <button
              key={lead.id}
              type="button"
              onMouseEnter={() => setHoveredId(lead.id)}
              onMouseLeave={() => setHoveredId(null)}
              onClick={() => onSelectLead(lead.id)}
              style={{ left: `${xPct}%`, top: `${yPct}%` }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 transition-transform ${
                isSelected ? "z-30 scale-125" : "z-20 hover:z-30 hover:scale-110"
              }`}
              title={`${lead.business_name} (${lead.lead_score})`}
            >
              <span
                className={`flex h-7 min-w-7 items-center justify-center rounded-full border-2 px-1.5 font-mono text-[10.5px] font-bold shadow-md ${pinColor} ${
                  isSelected ? "ring-4 ring-emerald-500/30" : ""
                }`}
              >
                {lead.lead_score}
              </span>
            </button>
          );
        })}
      </div>

      {/* Side Inspector Card */}
      <div className="flex flex-col justify-between rounded-2xl border border-[#E4E1D8] bg-[#FAF9F5] p-5 lg:col-span-4">
        {activePreview ? (
          <div>
            <div className="flex items-center justify-between">
              <span className="rounded border border-[#E4E1D8] bg-white px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[#4B4F5C]">
                {activePreview.sub_category || activePreview.category}
              </span>
              <span className="font-mono text-[11px] font-bold text-emerald-700">
                SCORE {activePreview.lead_score}/100
              </span>
            </div>

            <h3 className="mt-3 text-[19px] font-bold text-[#111216]">
              {activePreview.business_name}
            </h3>
            <p className="mt-1 text-[12.5px] text-[#4B4F5C]">
              {activePreview.address || `${activePreview.city}, ${activePreview.country}`}
            </p>

            <div className="mt-4 space-y-2">
              <div className="flex items-center gap-2 rounded-lg border border-[#E4E1D8] bg-white px-3 py-2 text-[12.5px]">
                <Phone className="h-3.5 w-3.5 text-[#7C8190]" />
                <span className="font-mono text-[#111216]">
                  {activePreview.phone || "No phone listed"}
                </span>
              </div>
              <div className="flex items-center gap-2 rounded-lg border border-[#E4E1D8] bg-white px-3 py-2 text-[12.5px]">
                <Mail className="h-3.5 w-3.5 text-blue-600" />
                <span className="truncate font-mono text-blue-700">
                  {activePreview.email || "No public email"}
                </span>
              </div>
              {activePreview.whatsapp_number ? (
                <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-[12px] font-semibold text-emerald-800">
                  <MessageCircle className="h-3.5 w-3.5" />
                  WhatsApp Ready (+{activePreview.whatsapp_number})
                </div>
              ) : null}
            </div>

            <div className="mt-4 rounded-xl border border-[#E4E1D8] bg-white p-3.5">
              <span className="font-mono text-[10px] font-semibold uppercase text-emerald-700">
                How to Approach
              </span>
              <p className="mt-1 text-[12.5px] leading-relaxed text-[#4B4F5C]">
                {activePreview.approach_strategy}
              </p>
            </div>
          </div>
        ) : null}

        {activePreview ? (
          <button
            type="button"
            onClick={() => onSelectLead(activePreview.id)}
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-[13px] font-bold text-white hover:bg-emerald-700"
          >
            <Sparkles className="h-4 w-4" />
            Open Outreach Studio
          </button>
        ) : null}
      </div>
    </div>
  );
}

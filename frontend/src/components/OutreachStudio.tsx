"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  CalendarClock,
  Check,
  Clock,
  Compass,
  Copy,
  ExternalLink,
  Globe,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Radar,
  RefreshCw,
  Save,
  User,
} from "lucide-react";
import {
  enrichSingleLead,
  fetchLeadSequence,
  type FollowUpStep,
  logLeadOutreach,
  patchLead,
  regenerateLeadDrafts,
} from "@/lib/api";
import type { LeadRecord, LeadStatus, OutreachChannel } from "@/lib/types";

interface OutreachStudioProps {
  lead: LeadRecord;
  onLeadUpdated: (updated: LeadRecord) => void;
  showFullPageLink?: boolean;
}

const STATUS_OPTIONS: { value: LeadStatus; label: string }[] = [
  { value: "new", label: "New" },
  { value: "qualified", label: "Qualified" },
  { value: "contacted", label: "Contacted" },
  { value: "replied", label: "Replied" },
  { value: "archived", label: "Archived" },
];

export function OutreachStudio({
  lead,
  onLeadUpdated,
  showFullPageLink = true,
}: OutreachStudioProps) {
  const [channel, setChannel] = useState<OutreachChannel>(
    lead.recommended_channel || (lead.whatsapp_number ? "whatsapp" : "email")
  );
  const [contactName, setContactName] = useState(lead.contact_name || "");
  const [email, setEmail] = useState(lead.email || "");
  const [phone, setPhone] = useState(lead.phone || "");
  const [notes, setNotes] = useState(lead.notes || "");
  const [emailSubject, setEmailSubject] = useState(lead.personalized_email_subject || "");
  const [emailBody, setEmailBody] = useState(lead.personalized_email_body || "");
  const [waMessage, setWaMessage] = useState(lead.personalized_whatsapp || "");
  const [saving, setSaving] = useState(false);
  const [savedFlag, setSavedFlag] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);
  const [regeneratingTone, setRegeneratingTone] = useState<string | null>(null);
  const [enriching, setEnriching] = useState(false);
  const [sequence, setSequence] = useState<FollowUpStep[]>([]);
  const [activeTouchIdx, setActiveTouchIdx] = useState<number>(0);

  useEffect(() => {
    setChannel(lead.recommended_channel || (lead.whatsapp_number ? "whatsapp" : "email"));
    setContactName(lead.contact_name || "");
    setEmail(lead.email || "");
    setPhone(lead.phone || "");
    setNotes(lead.notes || "");
    setEmailSubject(lead.personalized_email_subject || "");
    setEmailBody(lead.personalized_email_body || "");
    setWaMessage(lead.personalized_whatsapp || "");
    setSavedFlag(false);
    setActionFeedback(null);
    setActiveTouchIdx(0);

    fetchLeadSequence(lead.id)
      .then((res) => setSequence(res.sequence || []))
      .catch(() => setSequence([]));
  }, [lead]);

  const normalizedWaDigits = (lead.whatsapp_number || phone.replace(/\D/g, "")).replace(/\D/g, "");
  const mapUrl =
    lead.lat && lead.lon
      ? `https://www.google.com/maps/search/?api=1&query=${lead.lat},${lead.lon}`
      : null;

  async function handleSaveEdits() {
    setSaving(true);
    try {
      const updated = await patchLead(lead.id, {
        contact_name: contactName,
        email,
        phone,
        notes,
        personalized_email_subject: emailSubject,
        personalized_email_body: emailBody,
        personalized_whatsapp: waMessage,
      });
      onLeadUpdated(updated);
      setSavedFlag(true);
      setTimeout(() => setSavedFlag(false), 2000);
    } finally {
      setSaving(false);
    }
  }

  async function handleDeepScan() {
    if (!lead.website) {
      setActionFeedback("This business does not have a website URL to scan.");
      return;
    }
    setEnriching(true);
    setActionFeedback(null);
    try {
      const updated = await enrichSingleLead(lead.id);
      onLeadUpdated(updated);
      setContactName(updated.contact_name || "");
      setEmail(updated.email || "");
      setPhone(updated.phone || "");
      setEmailSubject(updated.personalized_email_subject || "");
      setEmailBody(updated.personalized_email_body || "");
      setWaMessage(updated.personalized_whatsapp || "");
      setActionFeedback(
        updated.email
          ? `Deep scan complete — verified ${updated.email} & refreshed score (${updated.lead_score}/100).`
          : `Deep scan complete — refreshed signals & score (${updated.lead_score}/100).`
      );
    } catch {
      setActionFeedback("Could not reach that business website right now.");
    } finally {
      setEnriching(false);
    }
  }

  function handleSelectSequenceTouch(idx: number) {
    setActiveTouchIdx(idx);
    const step = sequence[idx];
    if (!step) return;
    if (idx === 0) {
      setEmailSubject(lead.personalized_email_subject || step.email_subject);
      setEmailBody(lead.personalized_email_body || step.email_body);
      setWaMessage(lead.personalized_whatsapp || step.whatsapp);
    } else {
      setEmailSubject(step.email_subject);
      setEmailBody(step.email_body);
      setWaMessage(step.whatsapp);
    }
  }

  async function handleStatusChange(nextStatus: LeadStatus) {
    const updated = await patchLead(lead.id, { status: nextStatus });
    onLeadUpdated(updated);
  }

  async function handleRegenerateTone(tone: "consultative" | "casual" | "ultra_short") {
    setRegeneratingTone(tone);
    setActiveTouchIdx(0);
    try {
      const updated = await regenerateLeadDrafts(lead.id, tone);
      onLeadUpdated(updated);
      setEmailSubject(updated.personalized_email_subject);
      setEmailBody(updated.personalized_email_body);
      setWaMessage(updated.personalized_whatsapp);
      setActionFeedback(`Updated Email & WhatsApp tone to "${tone.replace("_", " ")}".`);
    } finally {
      setRegeneratingTone(null);
    }
  }

  async function handleCopy(key: string, text: string) {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1600);
  }

  async function handleLaunchWhatsApp() {
    if (!normalizedWaDigits) {
      setActionFeedback("Add a phone number with country code first to open WhatsApp.");
      return;
    }
    const url = `https://wa.me/${normalizedWaDigits}?text=${encodeURIComponent(waMessage)}`;
    window.open(url, "_blank", "noopener,noreferrer");

    const updated = await logLeadOutreach(lead.id, {
      channel: "whatsapp",
      recipient: `+${normalizedWaDigits}`,
      message: waMessage,
    });
    onLeadUpdated(updated);
    setActionFeedback("Opened WhatsApp composer & marked lead as Contacted.");
  }

  async function handleLaunchEmail() {
    if (!email.trim()) {
      setActionFeedback("Add an email address first to open your mail client.");
      return;
    }
    const mailto = `mailto:${encodeURIComponent(email.trim())}?subject=${encodeURIComponent(
      emailSubject
    )}&body=${encodeURIComponent(emailBody)}`;
    window.open(mailto, "_blank", "noopener,noreferrer");

    const updated = await logLeadOutreach(lead.id, {
      channel: "email",
      recipient: email.trim(),
      subject: emailSubject,
      message: emailBody,
    });
    onLeadUpdated(updated);
    setActionFeedback("Opened default email client & marked lead as Contacted.");
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="border-b border-[#E4E1D8] pb-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded border border-[#E4E1D8] bg-[#FAF9F5] px-2 py-0.5 font-mono text-[11px] font-medium text-[#4B4F5C]">
                {lead.sub_category || lead.category}
              </span>
              <span className="font-mono text-[11px] font-bold tabular-nums text-emerald-700">
                SCORE {lead.lead_score}/100
              </span>
            </div>
            <h2 className="mt-2 text-[22px] font-bold tracking-[-0.02em] text-[#111216]">
              {lead.business_name}
            </h2>
            {lead.address ? (
              <p className="mt-1 flex items-start gap-1.5 text-[13px] text-[#4B4F5C]">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#7C8190]" />
                <span>{lead.address}</span>
              </p>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            <select
              value={lead.status}
              onChange={(e) => handleStatusChange(e.target.value as LeadStatus)}
              aria-label="Lead status"
              className="rounded-lg border border-[#E4E1D8] bg-white px-2.5 py-1.5 text-[12px] font-semibold text-[#111216] outline-none focus:border-emerald-600"
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  Status: {opt.label}
                </option>
              ))}
            </select>
            {showFullPageLink ? (
              <Link
                href={`/leads/${lead.id}`}
                className="inline-flex items-center gap-1 rounded-lg border border-[#E4E1D8] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#111216] hover:border-[#111216]"
              >
                Full View
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            ) : null}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {lead.website ? (
            <a
              href={lead.website}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E1D8] bg-white px-2.5 py-1 text-[12px] font-medium text-blue-700 hover:border-blue-600"
            >
              <Globe className="h-3.5 w-3.5" />
              {lead.website.replace(/^https?:\/\/(www\.)?/, "").slice(0, 34)}
              <ExternalLink className="h-3 w-3 opacity-70" />
            </a>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[12px] font-medium text-amber-800">
              No public website listed
            </span>
          )}
          {mapUrl ? (
            <a
              href={mapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E1D8] bg-white px-2.5 py-1 text-[12px] font-medium text-[#4B4F5C] hover:border-[#111216] hover:text-[#111216]"
            >
              <Compass className="h-3.5 w-3.5" />
              Map Pin
            </a>
          ) : null}
          {lead.instagram ? (
            <a
              href={lead.instagram}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-pink-200 bg-pink-50 px-2.5 py-1 text-[11.5px] font-medium text-pink-800"
            >
              Instagram ↗
            </a>
          ) : null}
          {lead.linkedin ? (
            <a
              href={lead.linkedin}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11.5px] font-medium text-blue-800"
            >
              LinkedIn ↗
            </a>
          ) : null}
          {lead.facebook ? (
            <a
              href={lead.facebook}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11.5px] font-medium text-indigo-800"
            >
              Facebook ↗
            </a>
          ) : null}
          {lead.opening_hours ? (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E1D8] bg-white px-2.5 py-1 font-mono text-[11px] text-[#4B4F5C]">
              <Clock className="h-3 w-3" />
              {lead.opening_hours}
            </span>
          ) : null}
        </div>
      </div>

      <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-emerald-800">
            How to Approach
          </span>
          <span className="rounded border border-emerald-200 bg-white px-2 py-0.5 font-mono text-[10.5px] font-semibold text-emerald-800">
            BEST: {lead.recommended_channel.toUpperCase()}
          </span>
        </div>
        <p className="mt-2 text-[13.5px] leading-relaxed text-[#111216]">
          {lead.approach_strategy}
        </p>
        {lead.signals && lead.signals.length > 0 ? (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {lead.signals.map((sig) => (
              <span
                key={sig}
                className="rounded border border-emerald-200 bg-white px-2 py-0.5 text-[11px] text-[#4B4F5C]"
              >
                {sig}
              </span>
            ))}
          </div>
        ) : null}
      </div>

      <div className="rounded-xl border border-[#E4E1D8] bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#4B4F5C]">
            Contact Record
          </span>
          <div className="flex items-center gap-2">
            {lead.website ? (
              <button
                type="button"
                onClick={handleDeepScan}
                disabled={enriching}
                className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11.5px] font-semibold text-blue-800 hover:bg-blue-100 disabled:opacity-60"
              >
                {enriching ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Radar className="h-3.5 w-3.5" />
                )}
                {enriching ? "Scanning..." : "Deep-Scan Site"}
              </button>
            ) : null}
            <button
              type="button"
              onClick={handleSaveEdits}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E1D8] bg-[#FAF9F5] px-2.5 py-1 text-[12px] font-medium text-[#111216] hover:border-[#111216] disabled:opacity-60"
            >
              {savedFlag ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  Saved
                </>
              ) : (
                <>
                  <Save className="h-3.5 w-3.5" />
                  {saving ? "Saving..." : "Save Details"}
                </>
              )}
            </button>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="block">
            <span className="mb-1 flex items-center gap-1 text-[11px] font-medium text-[#4B4F5C]">
              <User className="h-3 w-3" /> Contact / Owner
            </span>
            <input
              type="text"
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              placeholder="Owner / Manager"
              className="w-full rounded-lg border border-[#E4E1D8] bg-[#FAF9F5] px-2.5 py-1.5 text-[13px] text-[#111216] outline-none focus:border-emerald-600 focus:bg-white"
            />
          </label>
          <label className="block">
            <span className="mb-1 flex items-center gap-1 text-[11px] font-medium text-[#4B4F5C]">
              <Phone className="h-3 w-3" /> Phone / WhatsApp
            </span>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+1 512 555 0199"
              className="w-full rounded-lg border border-[#E4E1D8] bg-[#FAF9F5] px-2.5 py-1.5 font-mono text-[12.5px] text-[#111216] outline-none focus:border-emerald-600 focus:bg-white"
            />
          </label>
          <label className="block">
            <span className="mb-1 flex items-center gap-1 text-[11px] font-medium text-[#4B4F5C]">
              <Mail className="h-3 w-3" /> Email Address
            </span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="owner@business.com"
              className="w-full rounded-lg border border-[#E4E1D8] bg-[#FAF9F5] px-2.5 py-1.5 font-mono text-[12.5px] text-[#111216] outline-none focus:border-blue-600 focus:bg-white"
            />
          </label>
        </div>
      </div>

      <div className="paper-card rounded-xl p-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ECE9E0] pb-3">
          <div>
            <h3 className="text-[14px] font-bold text-[#111216]">
              Choose Outreach Channel
            </h3>
            <p className="text-[12px] text-[#4B4F5C]">
              Switch follow-up day or tone, then launch directly on WhatsApp or Email.
            </p>
          </div>
          <div className="inline-flex rounded-lg border border-[#E4E1D8] bg-[#FAF9F5] p-1">
            <button
              type="button"
              onClick={() => setChannel("whatsapp")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[12.5px] font-semibold transition-all ${
                channel === "whatsapp"
                  ? "bg-emerald-600 text-white"
                  : "text-[#4B4F5C] hover:text-[#111216]"
              }`}
            >
              <MessageCircle className="h-3.5 w-3.5" />
              WhatsApp
            </button>
            <button
              type="button"
              onClick={() => setChannel("email")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[12.5px] font-semibold transition-all ${
                channel === "email"
                  ? "bg-blue-600 text-white"
                  : "text-[#4B4F5C] hover:text-[#111216]"
              }`}
            >
              <Mail className="h-3.5 w-3.5" />
              Email
            </button>
          </div>
        </div>

        {/* 3-Step Follow-up Sequence Selector */}
        {sequence.length > 0 ? (
          <div className="mt-3 flex flex-wrap items-center gap-1.5 border-b border-[#ECE9E0] pb-3">
            <span className="mr-1 inline-flex items-center gap-1 font-mono text-[10.5px] uppercase text-[#7C8190]">
              <CalendarClock className="h-3 w-3" />
              Sequence:
            </span>
            {sequence.map((step, idx) => (
              <button
                key={step.step}
                type="button"
                onClick={() => handleSelectSequenceTouch(idx)}
                className={`rounded-md px-2.5 py-1 text-[11.5px] font-semibold transition-colors ${
                  activeTouchIdx === idx
                    ? "bg-[#111216] text-white"
                    : "border border-[#E4E1D8] bg-[#FAF9F5] text-[#4B4F5C] hover:text-[#111216]"
                }`}
              >
                {step.step}
              </button>
            ))}
          </div>
        ) : null}

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="flex items-center gap-1 font-mono text-[10.5px] uppercase text-[#7C8190]">
            <RefreshCw className="h-3 w-3" />
            Tone:
          </span>
          {(
            [
              ["consultative", "Consultative"],
              ["casual", "Direct & Casual"],
              ["ultra_short", "Ultra-Short 2-Liner"],
            ] as const
          ).map(([tId, tLabel]) => (
            <button
              key={tId}
              type="button"
              disabled={regeneratingTone !== null}
              onClick={() => handleRegenerateTone(tId)}
              className="inline-flex items-center gap-1 rounded-md border border-[#E4E1D8] bg-[#FAF9F5] px-2.5 py-1 text-[11.5px] font-medium text-[#111216] hover:border-emerald-600 hover:text-emerald-700 disabled:opacity-50"
            >
              {regeneratingTone === tId ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : null}
              {tLabel}
            </button>
          ))}
        </div>

        {channel === "whatsapp" ? (
          <div className="mt-4 space-y-3">
            <div className="flex items-center justify-between text-[12px]">
              <span className="text-[#4B4F5C]">
                Target WhatsApp:{" "}
                <strong className="font-mono text-emerald-700">
                  {normalizedWaDigits ? `+${normalizedWaDigits}` : "Not available — enter phone above"}
                </strong>
              </span>
              <button
                type="button"
                onClick={() => handleCopy("wa", waMessage)}
                className="inline-flex items-center gap-1 text-[12px] font-medium text-[#4B4F5C] hover:text-[#111216]"
              >
                {copiedKey === "wa" ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" /> Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" /> Copy text
                  </>
                )}
              </button>
            </div>
            <textarea
              rows={5}
              value={waMessage}
              onChange={(e) => setWaMessage(e.target.value)}
              className="w-full rounded-lg border border-[#E4E1D8] bg-[#FAF9F5] p-3 text-[13.5px] leading-relaxed text-[#111216] outline-none focus:border-emerald-600 focus:bg-white"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={handleSaveEdits}
                className="rounded-lg border border-[#E4E1D8] px-3 py-2 text-[12.5px] font-medium text-[#111216] hover:border-[#111216]"
              >
                Save Draft
              </button>
              <button
                type="button"
                onClick={handleLaunchWhatsApp}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-[13px] font-bold text-white transition-colors hover:bg-emerald-700"
              >
                <MessageCircle className="h-4 w-4" />
                Open &amp; Send on WhatsApp
                <ArrowUpRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            <div className="flex items-center justify-between text-[12px]">
              <span className="text-[#4B4F5C]">
                Recipient:{" "}
                <strong className="font-mono text-blue-700">
                  {email || "No email captured — add above"}
                </strong>
              </span>
              <button
                type="button"
                onClick={() => handleCopy("email", `Subject: ${emailSubject}\n\n${emailBody}`)}
                className="inline-flex items-center gap-1 text-[12px] font-medium text-[#4B4F5C] hover:text-[#111216]"
              >
                {copiedKey === "email" ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" /> Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" /> Copy email
                  </>
                )}
              </button>
            </div>
            <div>
              <span className="mb-1 block text-[11px] font-medium text-[#4B4F5C]">Subject Line</span>
              <input
                type="text"
                value={emailSubject}
                onChange={(e) => setEmailSubject(e.target.value)}
                className="w-full rounded-lg border border-[#E4E1D8] bg-[#FAF9F5] px-3 py-2 text-[13px] font-medium text-[#111216] outline-none focus:border-blue-600 focus:bg-white"
              />
            </div>
            <div>
              <span className="mb-1 block text-[11px] font-medium text-[#4B4F5C]">Email Body</span>
              <textarea
                rows={7}
                value={emailBody}
                onChange={(e) => setEmailBody(e.target.value)}
                className="w-full rounded-lg border border-[#E4E1D8] bg-[#FAF9F5] p-3 text-[13.5px] leading-relaxed text-[#111216] outline-none focus:border-blue-600 focus:bg-white"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={handleSaveEdits}
                className="rounded-lg border border-[#E4E1D8] px-3 py-2 text-[12.5px] font-medium text-[#111216] hover:border-[#111216]"
              >
                Save Draft
              </button>
              <button
                type="button"
                onClick={handleLaunchEmail}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-[13px] font-bold text-white transition-colors hover:bg-blue-700"
              >
                <Mail className="h-4 w-4" />
                Open in Mail Client
                <ArrowUpRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {actionFeedback ? (
          <p className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-[12px] font-medium text-emerald-900">
            {actionFeedback}
          </p>
        ) : null}
      </div>

      <div className="rounded-xl border border-[#E4E1D8] bg-white p-4">
        <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#4B4F5C]">
          Internal Notes
        </span>
        <textarea
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Log call outcome, best time to follow up, or decision-maker details..."
          className="mt-2 w-full rounded-lg border border-[#E4E1D8] bg-[#FAF9F5] p-2.5 text-[13px] text-[#111216] outline-none focus:border-emerald-600 focus:bg-white"
        />

        {lead.outreach_events && lead.outreach_events.length > 0 ? (
          <div className="mt-4 border-t border-[#ECE9E0] pt-3">
            <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#7C8190]">
              Outreach History
            </span>
            <ul className="mt-2 space-y-2">
              {lead.outreach_events.map((ev) => (
                <li
                  key={ev.id}
                  className="flex items-center justify-between rounded-lg border border-[#ECE9E0] bg-[#FAF9F5] px-3 py-2 text-[12px]"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                        ev.channel === "whatsapp"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-blue-100 text-blue-800"
                      }`}
                    >
                      {ev.channel}
                    </span>
                    <span className="font-mono text-[#111216]">{ev.recipient}</span>
                  </div>
                  <span className="font-mono text-[11px] text-[#7C8190]">
                    {new Date(ev.created_at).toLocaleString()}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </div>
  );
}

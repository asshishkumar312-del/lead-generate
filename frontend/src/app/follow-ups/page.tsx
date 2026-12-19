"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AlertCircle, BarChart3, Check, Loader2, Mail, Phone, Plus } from "lucide-react";
import { TopBar } from "@/components/TopBar";
import { fetchPipeline, getAuthToken, patchLead } from "@/lib/api";
import { STAGES, dayLabel, localDay, stageOf } from "@/lib/stages";
import type { FollowUp, LeadStatus, Pipeline } from "@/lib/types";

type State = { kind: "loading" } | { kind: "guest" } | { kind: "error"; message: string } | { kind: "ready"; data: Pipeline };

const ACTIVE = STAGES.filter((s) => !["new", "archived"].includes(s.value));

export default function CrmPage() {
  const [state, setState] = useState<State>({ kind: "loading" });
  const [busyId, setBusyId] = useState("");
  const [problem, setProblem] = useState("");

  async function load() {
    if (!getAuthToken()) return setState({ kind: "guest" });
    try {
      setState({ kind: "ready", data: await fetchPipeline() });
    } catch (err) {
      setState({ kind: "error", message: err instanceof Error ? err.message : "Could not load your CRM." });
    }
  }

  useEffect(() => {
    void Promise.resolve().then(load);
  }, []);

  async function change(item: FollowUp, updates: { follow_up_on?: string; status?: LeadStatus }) {
    setBusyId(item.id);
    setProblem("");
    try {
      await patchLead(item.id, updates);
      await load();
    } catch (err) {
      setProblem(err instanceof Error ? err.message : "That was not saved. Please try again.");
    } finally {
      setBusyId("");
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF9F5]">
      <TopBar activeTab="followups" />
      <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-[36px] font-extrabold leading-none tracking-[-0.04em] text-[#111216] sm:text-[52px]">CRM</h1>
            <p className="mt-3 max-w-2xl text-[16px] leading-relaxed text-[#4B4F5C]">
              Who to contact today, where every business stands, and how your sales are going. All in one place.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link href="/" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-700 px-5 text-[15px] font-bold text-white hover:bg-emerald-800">
              <Plus className="h-4 w-4" aria-hidden="true" />
              New search
            </Link>
            <Link href="/runs" className="inline-flex min-h-11 items-center rounded-xl border border-[#D9D4C5] bg-white px-5 text-[15px] font-bold text-[#111216] hover:border-[#111216]">
              Saved lists
            </Link>
          </div>
        </div>

        {problem ? (
          <p role="alert" className="mt-6 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[14px] text-rose-800">
            {problem}
          </p>
        ) : null}

        {state.kind === "loading" ? (
          <p className="flex items-center justify-center py-24 text-[14px] text-[#4B4F5C]">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-emerald-700" />
            Loading your CRM...
          </p>
        ) : state.kind === "guest" ? (
          <Empty
            title="Create a free account to use the CRM"
            text="Your lists, stages, notes and reminders are saved to your account, so you can open them on any device."
            href="/register?next=/follow-ups"
            action="Create free account"
          />
        ) : state.kind === "error" ? (
          <p className="paper-card mt-8 flex items-center gap-2 rounded-2xl p-6 text-[14px] text-rose-700">
            <AlertCircle className="h-5 w-5 shrink-0" />
            {state.message}
          </p>
        ) : (
          <Dashboard data={state.data} busyId={busyId} onChange={change} />
        )}
      </main>
    </div>
  );
}

function Empty({ title, text, href, action }: { title: string; text: string; href: string; action: string }) {
  return (
    <div className="paper-card mt-8 rounded-2xl p-8 text-center sm:p-10">
      <h2 className="text-[18px] font-bold text-[#111216]">{title}</h2>
      <p className="mx-auto mt-1.5 max-w-md text-[15px] text-[#4B4F5C]">{text}</p>
      <Link href={href} className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-emerald-700 px-5 text-[15px] font-bold text-white hover:bg-emerald-800">
        {action}
      </Link>
    </div>
  );
}

function Tile({ label, value, note, tone }: { label: string; value: number; note: string; tone?: "late" | "today" }) {
  const ring = tone === "late" && value > 0 ? "ring-rose-300" : tone === "today" && value > 0 ? "ring-[#FFCC5C]" : "ring-[#E4E1D8]";
  return (
    <div className={`rounded-2xl bg-white p-5 ring-1 ${ring}`}>
      <p className="text-[14px] font-semibold text-[#4B4F5C]">{label}</p>
      <p className="mt-2 text-[40px] font-extrabold leading-none tracking-[-0.03em] text-[#111216] tabular-nums">{value.toLocaleString()}</p>
      <p className="mt-2 text-[13.5px] leading-snug text-[#4B4F5C]">{note}</p>
    </div>
  );
}

function Dashboard({
  data,
  busyId,
  onChange,
}: {
  data: Pipeline;
  busyId: string;
  onChange: (item: FollowUp, updates: { follow_up_on?: string; status?: LeadStatus }) => void;
}) {
  const today = localDay();
  const count = (s: LeadStatus) => data.counts[s] ?? 0;
  const total = STAGES.reduce((sum, s) => sum + count(s.value), 0);
  const contacted = count("contacted") + count("replied") + count("proposal") + count("won");
  const answered = count("replied") + count("proposal") + count("won");
  const late = data.follow_ups.filter((f) => f.follow_up_on < today);
  const todays = data.follow_ups.filter((f) => f.follow_up_on === today);
  const coming = data.follow_ups.filter((f) => f.follow_up_on > today);
  const groups = [
    { title: "Late", items: late },
    { title: "Today", items: todays },
    { title: "Coming up", items: coming },
  ].filter((g) => g.items.length);

  return (
    <>
      <section className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Tile label="Late" value={late.length} note="Reminders that were due before today." tone="late" />
        <Tile label="Due today" value={todays.length} note="Reminders for today." tone="today" />
        <Tile label="Businesses in your CRM" value={total} note={`${contacted} contacted so far.`} />
        <Tile label="Won" value={count("won")} note={`${answered} answered, ${count("proposal")} with a proposal.`} />
      </section>

      <section className="mt-6 rounded-[22px] bg-white p-5 ring-1 ring-[#E4E1D8] sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[18px] font-extrabold text-[#111216]">Pipeline</h2>
          <p className="text-[14px] text-[#4B4F5C]">{total} businesses</p>
        </div>
        <div className="mt-4 flex h-3.5 overflow-hidden rounded-full bg-[#F3F1EA]" aria-hidden="true">
          {ACTIVE.map((s) => (
            <span key={s.value} className={`${s.dot} h-full`} style={{ width: `${total ? (count(s.value) / total) * 100 : 0}%` }} />
          ))}
        </div>
        <ul className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          {STAGES.filter((s) => s.value !== "archived").map((s) => (
            <li key={s.value} className="rounded-xl bg-[#FAF9F5] px-3.5 py-3 ring-1 ring-[#EFEBDF]">
              <p className="flex items-center gap-2 text-[14px] font-semibold text-[#272A34]">
                <span className={`h-2.5 w-2.5 rounded-full ${s.dot}`} aria-hidden="true" />
                {s.label}
              </p>
              <p className="mt-1 text-[24px] font-extrabold leading-none text-[#111216] tabular-nums">{count(s.value)}</p>
            </li>
          ))}
        </ul>
      </section>

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_400px] xl:gap-12">
        <div className="space-y-9">
          <h2 className="text-[22px] font-extrabold tracking-[-0.02em] text-[#111216]">Work list</h2>
          {groups.length === 0 ? (
            <Empty
              title="Nothing to follow up"
              text="Open a business in one of your lists, send a message or set a reminder. It will show up here."
              href="/runs"
              action="Open saved lists"
            />
          ) : (
            groups.map((g) => (
              <section key={g.title}>
                <h3 className="flex items-center gap-2.5 text-[18px] font-extrabold tracking-[-0.02em] text-[#111216]">
                  {g.title}
                  <span className={`rounded-full px-2.5 py-0.5 text-[14px] tabular-nums ${g.title === "Late" ? "bg-rose-600 text-white" : g.title === "Today" ? "bg-[#FFCC5C] text-[#2B1E00]" : "bg-[#E4DFCF] text-[#111216]"}`}>
                    {g.items.length}
                  </span>
                </h3>
                <ul className="mt-3 divide-y divide-[#E4E1D8] rounded-[22px] bg-white ring-1 ring-[#DAD6CA]">
                  {g.items.map((f) => (
                    <Row key={f.id} item={f} today={today} busy={busyId === f.id} onChange={onChange} />
                  ))}
                </ul>
              </section>
            ))
          )}
        </div>

        <aside className="space-y-5 lg:sticky lg:top-24">
          <div className="rounded-[26px] bg-[#06281E] p-6 text-white sm:p-8">
            <h2 className="flex items-center gap-2 text-[22px] font-extrabold tracking-[-0.025em]">
              <BarChart3 className="h-5 w-5 text-[#FFCC5C]" aria-hidden="true" />
              Your sales so far
            </h2>
            <p className="mt-2 text-[16px] leading-relaxed text-emerald-50">
              {contacted === 0
                ? "You have not contacted anyone yet. These numbers fill in as you move businesses through the stages."
                : `${answered} of the ${contacted} businesses you contacted answered (${Math.round((answered / contacted) * 100)}%). ${count("won")} became ${count("won") === 1 ? "a customer" : "customers"}.`}
            </p>
            <dl className="mt-6 space-y-4">
              {ACTIVE.map((s) => (
                <div key={s.value} className="grid grid-cols-[1fr_auto] items-end gap-x-3 gap-y-1.5 text-[15px]">
                  <dt className="text-emerald-50">{s.label}</dt>
                  <dd className="order-last col-span-2 h-2.5 rounded-full bg-white/12" aria-hidden="true">
                    <span className="block h-2.5 rounded-full bg-[#FFCC5C]" style={{ width: `${total ? (count(s.value) / total) * 100 : 0}%` }} />
                  </dd>
                  <dd className="text-right text-[20px] font-extrabold leading-none tabular-nums">{count(s.value)}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-6 border-t border-white/15 pt-5 text-[14px] leading-relaxed text-emerald-100/85">
              Last 30 days: {data.messages_30d} {data.messages_30d === 1 ? "message" : "messages"} opened for {data.businesses_messaged_30d}{" "}
              {data.businesses_messaged_30d === 1 ? "business" : "businesses"}. We cannot see whether you pressed send.
            </p>
          </div>

          <div className="rounded-[22px] bg-white p-5 ring-1 ring-[#E4E1D8] sm:p-6">
            <h2 className="text-[18px] font-extrabold text-[#111216]">Do more</h2>
            <ul className="mt-3 divide-y divide-[#E4E1D8] text-[15px]">
              <li><Link href="/" className="flex min-h-11 items-center font-semibold text-emerald-800 hover:underline">Find new businesses</Link></li>
              <li><Link href="/runs" className="flex min-h-11 items-center font-semibold text-emerald-800 hover:underline">Saved lists and downloads</Link></li>
              <li><Link href="/watches" className="flex min-h-11 items-center font-semibold text-emerald-800 hover:underline">Lead Watch: new businesses in your areas</Link></li>
              <li><Link href="/pricing" className="flex min-h-11 items-center font-semibold text-emerald-800 hover:underline">Credit packs for more leads</Link></li>
            </ul>
          </div>
        </aside>
      </div>
    </>
  );
}

function Row({
  item: f,
  today,
  busy,
  onChange,
}: {
  item: FollowUp;
  today: string;
  busy: boolean;
  onChange: (item: FollowUp, updates: { follow_up_on?: string; status?: LeadStatus }) => void;
}) {
  return (
    <li className="flex flex-col gap-4 p-5 sm:p-6 xl:flex-row xl:items-center xl:justify-between">
      <div className="min-w-0">
        <Link href={`/leads/${f.id}`} className="inline-block py-1 text-[19px] font-extrabold tracking-[-0.015em] text-[#111216] hover:underline">
          {f.business_name}
        </Link>
        <p className="text-[15px] text-[#4B4F5C]">
          {f.sub_category || f.category} in {f.city}. {stageOf(f.status).label}.{" "}
          <span className={f.follow_up_on < today ? "font-semibold text-rose-700" : ""}>{dayLabel(f.follow_up_on)}</span>
        </p>
        <p className="mt-0.5 flex flex-wrap gap-x-5 text-[15px]">
          {f.phone ? (
            <a href={`tel:${f.phone.replace(/[^\d+]/g, "")}`} className="inline-flex items-center gap-1.5 py-1.5 text-emerald-800">
              <Phone className="h-3.5 w-3.5" aria-hidden="true" />
              {f.phone}
            </a>
          ) : null}
          {f.email ? (
            <a href={`mailto:${f.email}`} className="inline-flex min-w-0 items-center gap-1.5 break-all py-1.5 text-emerald-800">
              <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {f.email}
            </a>
          ) : null}
        </p>
        {f.notes.trim() ? <p className="mt-1.5 line-clamp-2 rounded-lg bg-[#F3F1EA] px-3 py-2 text-[14.5px] text-[#272A34]">Note: {f.notes}</p> : null}
      </div>
      <div className="flex shrink-0 flex-wrap gap-2">
        <select
          value={f.status}
          disabled={busy}
          onChange={(e) => onChange(f, { status: e.target.value as LeadStatus })}
          aria-label={`Stage for ${f.business_name}`}
          className="h-11 rounded-xl border border-[#E4E1D8] bg-white px-2.5 text-[16px] text-[#111216] max-sm:basis-full sm:text-[14px]"
        >
          {STAGES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
        <button
          type="button"
          disabled={busy}
          onClick={() => onChange(f, { follow_up_on: localDay(3) })}
          className="h-11 rounded-xl border border-[#E4E1D8] bg-white px-3 text-[14px] font-semibold text-[#111216] hover:border-[#111216] disabled:opacity-60 max-sm:flex-1"
        >
          Remind in 3 days
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => onChange(f, { follow_up_on: "" })}
          className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 text-[14px] font-bold text-white hover:bg-emerald-800 disabled:opacity-60 max-sm:flex-1"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Check className="h-4 w-4" aria-hidden="true" />}
          Done
        </button>
      </div>
    </li>
  );
}

"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AlertCircle, Check, Loader2, Mail, Phone } from "lucide-react";
import { TopBar } from "@/components/TopBar";
import { fetchPipeline, getAuthToken, patchLead } from "@/lib/api";
import { STAGES, dayLabel, localDay, stageOf } from "@/lib/stages";
import type { FollowUp, LeadStatus, Pipeline } from "@/lib/types";

type State = { kind: "loading" } | { kind: "guest" } | { kind: "error"; message: string } | { kind: "ready"; data: Pipeline };

const ACTIVE = STAGES.filter((s) => !["new", "archived"].includes(s.value));

export default function FollowUpsPage() {
  const [state, setState] = useState<State>({ kind: "loading" });
  const [busyId, setBusyId] = useState("");
  const [problem, setProblem] = useState("");

  async function load() {
    if (!getAuthToken()) return setState({ kind: "guest" });
    try {
      setState({ kind: "ready", data: await fetchPipeline() });
    } catch (err) {
      setState({ kind: "error", message: err instanceof Error ? err.message : "Could not load your follow-ups." });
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
      <main className="mx-auto w-full max-w-[1000px] flex-1 px-4 py-8 sm:px-6 lg:px-8">
        <h1 className="text-[28px] font-extrabold tracking-[-0.02em] text-[#111216] sm:text-[34px]">Follow-ups</h1>
        <p className="mt-1.5 max-w-2xl text-[15px] leading-relaxed text-[#4B4F5C]">
          Who to contact today, and how your sales are going. Sending a message from a list sets a reminder for 3 days later.
        </p>
        {problem ? (
          <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[14px] text-rose-800">
            {problem}
          </p>
        ) : null}
        {state.kind === "loading" ? (
          <p className="flex items-center justify-center py-20 text-[14px] text-[#4B4F5C]">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-emerald-700" />
            Loading your follow-ups...
          </p>
        ) : state.kind === "guest" ? (
          <Empty
            title="Create a free account to keep follow-ups"
            text="Your lists, notes and reminders are saved to your account, so you can open them on any device."
            href="/register?next=/follow-ups"
            action="Create free account"
          />
        ) : state.kind === "error" ? (
          <p className="paper-card mt-8 flex items-center gap-2 rounded-2xl p-6 text-[14px] text-rose-700">
            <AlertCircle className="h-5 w-5 shrink-0" />
            {state.message}
          </p>
        ) : (
          <Ready data={state.data} busyId={busyId} onChange={change} />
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
      <Link
        href={href}
        className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-emerald-700 px-5 text-[15px] font-bold text-white hover:bg-emerald-800"
      >
        {action}
      </Link>
    </div>
  );
}

function Ready({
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
  const contacted = count("contacted") + count("replied") + count("proposal") + count("won");
  const answered = count("replied") + count("proposal") + count("won");
  const most = Math.max(1, ...ACTIVE.map((s) => count(s.value)));
  const groups = [
    { title: "Late", items: data.follow_ups.filter((f) => f.follow_up_on < today) },
    { title: "Today", items: data.follow_ups.filter((f) => f.follow_up_on === today) },
    { title: "Coming up", items: data.follow_ups.filter((f) => f.follow_up_on > today) },
  ].filter((g) => g.items.length);

  return (
    <>
      {groups.length === 0 ? (
        <Empty
          title="Nothing to follow up"
          text="Open a business in one of your lists and send a message, or choose a follow-up date. It will show up here."
          href="/runs"
          action="Open saved lists"
        />
      ) : (
        groups.map((g) => (
          <section key={g.title} className="mt-7">
            <h2 className="text-[18px] font-bold text-[#111216]">
              {g.title} ({g.items.length})
            </h2>
            <ul className="paper-card mt-3 divide-y divide-[#ECE9E0] rounded-2xl">
              {g.items.map((f) => (
                <li key={f.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <Link href={`/leads/${f.id}`} className="inline-block py-1 text-[16px] font-bold text-[#111216] hover:underline">
                      {f.business_name}
                    </Link>
                    <p className="text-[13.5px] text-[#4B4F5C]">
                      {f.sub_category || f.category} in {f.city}. {stageOf(f.status).label}.{" "}
                      <span className={f.follow_up_on < today ? "font-semibold text-rose-700" : ""}>{dayLabel(f.follow_up_on)}</span>
                    </p>
                    <p className="mt-0.5 flex flex-wrap gap-x-4 text-[13.5px]">
                      {f.phone ? (
                        <a href={`tel:${f.phone.replace(/[^\d+]/g, "")}`} className="inline-flex items-center gap-1.5 py-1.5 text-emerald-800">
                          <Phone className="h-3.5 w-3.5" />
                          {f.phone}
                        </a>
                      ) : null}
                      {f.email ? (
                        <a href={`mailto:${f.email}`} className="inline-flex min-w-0 items-center gap-1.5 break-all py-1.5 text-emerald-800">
                          <Mail className="h-3.5 w-3.5 shrink-0" />
                          {f.email}
                        </a>
                      ) : null}
                    </p>
                    {f.notes.trim() ? <p className="mt-1 line-clamp-2 text-[13.5px] text-[#4B4F5C]">Note: {f.notes}</p> : null}
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2">
                    <select
                      value={f.status}
                      disabled={busyId === f.id}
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
                      disabled={busyId === f.id}
                      onClick={() => onChange(f, { follow_up_on: localDay(3) })}
                      className="h-11 rounded-xl border border-[#E4E1D8] bg-white px-3 text-[14px] max-sm:flex-1 font-semibold text-[#111216] hover:border-[#111216] disabled:opacity-60"
                    >
                      In 3 days
                    </button>
                    <button
                      type="button"
                      disabled={busyId === f.id}
                      onClick={() => onChange(f, { follow_up_on: "" })}
                      className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 max-sm:flex-1 text-[14px] font-bold text-white hover:bg-emerald-800 disabled:opacity-60"
                    >
                      <Check className="h-4 w-4" />
                      Done
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}

      <section className="mt-10">
        <h2 className="text-[18px] font-bold text-[#111216]">Your sales so far</h2>
        <div className="paper-card mt-3 rounded-2xl p-5">
          <p className="text-[15px] text-[#4B4F5C]">
            {contacted === 0
              ? "You have not contacted anyone yet. These numbers fill in as you move businesses through the stages."
              : `${answered} of the ${contacted} businesses you contacted answered (${Math.round((answered / contacted) * 100)}%). ${count("won")} became ${count("won") === 1 ? "a customer" : "customers"}.`}
          </p>
          <dl className="mt-4 space-y-2.5">
            {ACTIVE.map((s) => (
              <div key={s.value} className="grid grid-cols-[112px_1fr_32px] items-center gap-3 text-[14px]">
                <dt className="text-[#111216]">{s.label}</dt>
                <dd className="h-3 rounded-full bg-[#F3F1EA]" aria-hidden="true">
                  <span className="block h-3 rounded-full bg-emerald-700" style={{ width: `${(count(s.value) / most) * 100}%` }} />
                </dd>
                <dd className="text-right font-semibold tabular-nums text-[#111216]">{count(s.value)}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-[13.5px] text-[#4B4F5C]">
            Last 30 days: {data.messages_30d} {data.messages_30d === 1 ? "message" : "messages"} opened for {data.businesses_messaged_30d}{" "}
            {data.businesses_messaged_30d === 1 ? "business" : "businesses"}. We cannot see whether you pressed send.
          </p>
        </div>
      </section>
    </>
  );
}

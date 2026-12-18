"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Loader2, RefreshCw, RotateCcw, Search, ShieldAlert, X } from "lucide-react";
import { TopBar } from "@/components/TopBar";
import { adminApi, fetchCurrentUser } from "@/lib/api";
import type {
  AdminAccount,
  AdminEvent,
  AdminOverview,
  AdminPayment,
  AdminRun,
  AdminUserRow,
} from "@/lib/types";

type Tab = "overview" | "accounts" | "searches" | "payments" | "activity";

const TABS: { id: Tab; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "accounts", label: "Accounts" },
  { id: "searches", label: "Searches" },
  { id: "payments", label: "Payments" },
  { id: "activity", label: "Activity log" },
];

const EVENT_LABELS: Record<string, string> = {
  signup: "Signed up",
  login: "Signed in",
  login_failed: "Wrong password",
  search_started: "Started a search",
  export: "Exported leads",
  payment_paid: "Paid for a pack",
  admin_credits_changed: "Admin changed credits",
  admin_account_suspended: "Admin suspended account",
  admin_account_reactivated: "Admin reactivated account",
  admin_viewed_search: "Admin opened a search",
  admin_search_retried: "Admin retried a search",
  admin_reset_code_created: "Admin made a reset code",
  password_reset: "Reset password",
  recovery_key_created: "Made a new recovery key",
};

function when(iso: string | null | undefined): string {
  if (!iso) return "never";
  const d = new Date(iso);
  const mins = Math.round((Date.now() - d.getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  if (mins < 60 * 24) return `${Math.round(mins / 60)} h ago`;
  if (mins < 60 * 24 * 14) return `${Math.round(mins / 1440)} days ago`;
  return d.toLocaleDateString();
}

function money(totals: Record<string, number>): string {
  const parts = Object.entries(totals).map(([cur, v]) =>
    new Intl.NumberFormat(cur === "INR" ? "en-IN" : "en-US", { style: "currency", currency: cur }).format(v),
  );
  return parts.length ? parts.join(" + ") : "$0";
}

function describe(e: AdminEvent): string {
  const d = (e.detail || {}) as Record<string, unknown>;
  switch (e.event_type) {
    case "search_started":
      return `${d.category ?? ""} in ${d.city ?? ""}, ${d.country ?? ""} · ${d.target ?? ""} leads${d.guest ? " · guest" : ""}`;
    case "export":
      return `${d.rows ?? 0} rows as ${String(d.format ?? "").toUpperCase()}`;
    case "payment_paid":
      return `${d.pack ?? ""} · ${d.credits ?? ""} credits · ${d.amount ?? ""} ${d.currency ?? ""}${d.test ? " · TEST" : ""}`;
    case "admin_credits_changed":
      return `${Number(d.delta) > 0 ? "+" : ""}${d.delta} credits (${d.before} → ${d.after}) · ${d.reason ?? ""}`;
    case "admin_account_suspended":
      return String(d.reason ?? "");
    default:
      return d.run_id ? `search ${String(d.run_id).slice(0, 8)}` : "";
  }
}

const card = "rounded-2xl border border-[#E4E1D8] bg-white";
const th = "px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-[0.08em] text-[#6B6F7B]";
const td = "px-3 py-2 align-top text-[13px] text-[#111216]";

function StatusPill({ status }: { status: string }) {
  const tone =
    status === "completed" || status === "paid" || status === "active"
      ? "bg-emerald-50 text-emerald-700"
      : status === "failed" || status === "suspended"
        ? "bg-rose-50 text-rose-700"
        : "bg-amber-50 text-amber-700";
  return <span className={`rounded-full px-2 py-0.5 text-[11.5px] font-semibold ${tone}`}>{status}</span>;
}

function Stat({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className={`${card} p-4`}>
      <div className="text-[12px] font-medium text-[#6B6F7B]">{label}</div>
      <div className="mt-1 text-[24px] font-extrabold tracking-[-0.02em] text-[#111216]">{value}</div>
      {hint ? <div className="mt-0.5 text-[12px] text-[#6B6F7B]">{hint}</div> : null}
    </div>
  );
}

function OverviewTab() {
  const [data, setData] = useState<AdminOverview | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    adminApi.overview().then(setData).catch((e: Error) => setError(e.message));
  }, []);
  if (error) return <p className="text-rose-700">{error}</p>;
  if (!data) return <Spinner />;
  const { users, searches, revenue, credits } = data;
  return (
    <div className="space-y-6">
      <section>
        <h2 className="mb-2 text-[14px] font-bold text-[#111216]">Money</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Revenue, last 30 days" value={money(revenue.last_30d)} hint={`${revenue.orders_paid_30d} paid orders`} />
          <Stat label="Revenue, all time" value={money(revenue.all_time)} hint="Live payments only" />
          <Stat label="Paying accounts" value={users.paying} hint={`of ${users.total} accounts`} />
          <Stat label="Test payments" value={revenue.test_orders_paid} hint="Razorpay test mode, not counted" />
        </div>
      </section>
      <section>
        <h2 className="mb-2 text-[14px] font-bold text-[#111216]">People</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Accounts" value={users.total} hint={`${users.new_24h} new today · ${users.new_7d} this week`} />
          <Stat label="Active this week" value={users.active_7d} />
          <Stat label="Guest searches this week" value={searches.guest_7d} hint="Visitors who have not signed up" />
          <Stat label="Suspended" value={users.suspended} />
        </div>
      </section>
      <section>
        <h2 className="mb-2 text-[14px] font-bold text-[#111216]">Searches</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Searches today" value={searches.last_24h} hint={`${searches.last_7d} this week`} />
          <Stat label="Businesses found this week" value={searches.leads_found_7d} />
          <Stat
            label="Failed this week"
            value={searches.failed_7d}
            hint={searches.last_7d ? `${Math.round((searches.failed_7d / searches.last_7d) * 100)}% of searches` : undefined}
          />
          <Stat
            label="Queue now"
            value={`${searches.queued_now} waiting · ${searches.running_now} running`}
            hint={searches.avg_seconds_7d ? `Average search takes ${searches.avg_seconds_7d}s` : undefined}
          />
        </div>
      </section>
      <section>
        <h2 className="mb-2 text-[14px] font-bold text-[#111216]">Credits</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Credits given or sold" value={credits.granted.toLocaleString()} />
          <Stat label="Credits used" value={credits.used.toLocaleString()} />
        </div>
      </section>
    </div>
  );
}

function Spinner() {
  return (
    <div className="flex items-center gap-2 py-10 text-[13px] text-[#4B4F5C]">
      <Loader2 className="h-4 w-4 animate-spin text-emerald-600" /> Loading...
    </div>
  );
}

function AccountsTab({ onOpen }: { onOpen: (id: string) => void }) {
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [rows, setRows] = useState<AdminUserRow[] | null>(null);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  useEffect(() => {
    adminApi.users(query, offset).then((d) => {
      setRows(d.users);
      setTotal(d.total);
    });
  }, [query, offset]);
  return (
    <div className="space-y-3">
      <form
        className="flex max-w-md items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          setOffset(0);
          setQuery(q);
        }}
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#6B6F7B]" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name, email or company"
            className="w-full rounded-xl border border-[#E4E1D8] bg-white py-2 pl-9 pr-3 text-[13.5px] outline-none focus:border-emerald-500"
          />
        </div>
        <button className="rounded-xl bg-[#111216] px-4 py-2 text-[13px] font-semibold text-white">Search</button>
      </form>
      {!rows ? (
        <Spinner />
      ) : (
        <div className={`${card} overflow-x-auto`}>
          <table className="w-full min-w-[860px]">
            <thead className="border-b border-[#E4E1D8] bg-[#FAF9F5]">
              <tr>
                <th className={th}>Account</th>
                <th className={th}>Plan</th>
                <th className={th}>Credits left</th>
                <th className={th}>Searches</th>
                <th className={th}>Paid packs</th>
                <th className={th}>Joined</th>
                <th className={th}>Last seen</th>
                <th className={th}>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((u) => (
                <tr
                  key={u.id}
                  onClick={() => onOpen(u.id)}
                  className="cursor-pointer border-b border-[#F0EEE8] last:border-0 hover:bg-emerald-50/40"
                >
                  <td className={td}>
                    <div className="font-semibold">{u.name}</div>
                    <div className="text-[12px] text-[#6B6F7B]">
                      {u.email}
                      {u.company ? ` · ${u.company}` : ""}
                    </div>
                  </td>
                  <td className={td}>{u.plan === "credits" ? "Paid credits" : u.plan === "free_trial" ? "Free" : u.plan}</td>
                  <td className={td}>
                    {Math.max(0, u.credits_total - u.credits_used)} / {u.credits_total}
                  </td>
                  <td className={td}>
                    {u.searches}
                    {u.last_search_at ? <div className="text-[12px] text-[#6B6F7B]">last {when(u.last_search_at)}</div> : null}
                  </td>
                  <td className={td}>{u.paid_orders}</td>
                  <td className={td}>{when(u.created_at)}</td>
                  <td className={td}>{when(u.last_seen_at)}</td>
                  <td className={td}>
                    <StatusPill status={u.status} />
                  </td>
                </tr>
              ))}
              {!rows.length ? (
                <tr>
                  <td className={`${td} text-[#6B6F7B]`} colSpan={8}>
                    No accounts found.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      )}
      <div className="flex items-center justify-between text-[12.5px] text-[#6B6F7B]">
        <span>
          {total ? `${offset + 1}–${Math.min(offset + 50, total)} of ${total}` : ""}
        </span>
        <div className="flex gap-2">
          <button disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - 50))} className="rounded-lg border border-[#E4E1D8] bg-white px-3 py-1 disabled:opacity-40">
            Previous
          </button>
          <button disabled={offset + 50 >= total} onClick={() => setOffset(offset + 50)} className="rounded-lg border border-[#E4E1D8] bg-white px-3 py-1 disabled:opacity-40">
            Next
          </button>
        </div>
      </div>
    </div>
  );
}

function RunsTable({ runs, onRetry, onOpenUser }: { runs: AdminRun[]; onRetry?: (id: string) => void; onOpenUser?: (id: string) => void }) {
  return (
    <div className={`${card} overflow-x-auto`}>
      <table className="w-full min-w-[820px]">
        <thead className="border-b border-[#E4E1D8] bg-[#FAF9F5]">
          <tr>
            <th className={th}>Search</th>
            <th className={th}>Who</th>
            <th className={th}>Found</th>
            <th className={th}>Credits</th>
            <th className={th}>Took</th>
            <th className={th}>When</th>
            <th className={th}>Status</th>
          </tr>
        </thead>
        <tbody>
          {runs.map((r) => {
            const took =
              r.started_at && r.completed_at
                ? `${Math.round((new Date(r.completed_at).getTime() - new Date(r.started_at).getTime()) / 1000)}s`
                : "";
            return (
              <tr key={r.id} className="border-b border-[#F0EEE8] last:border-0">
                <td className={td}>
                  <div className="font-semibold">{r.custom_keyword || r.category.replace(/_/g, " ")}</div>
                  <div className="text-[12px] text-[#6B6F7B]">
                    {[r.area, r.city, r.country].filter(Boolean).join(", ")} · asked for {r.target_count} · {r.freshness_mode.replace(/_/g, " ")}
                  </div>
                  {r.error_message ? <div className="mt-0.5 text-[12px] text-rose-700">{r.error_message}</div> : null}
                </td>
                <td className={td}>
                  {r.user_email ? (
                    onOpenUser && r.user_id ? (
                      <button className="text-left text-emerald-700 hover:underline" onClick={() => onOpenUser(r.user_id!)}>
                        {r.user_email}
                      </button>
                    ) : (
                      r.user_email
                    )
                  ) : (
                    <span className="text-[#6B6F7B]">Guest</span>
                  )}
                </td>
                <td className={td}>{r.lead_count}</td>
                <td className={td}>{r.credits_charged}</td>
                <td className={td}>{took}</td>
                <td className={td}>{when(r.created_at)}</td>
                <td className={td}>
                  <div className="flex items-center gap-2">
                    <StatusPill status={r.status} />
                    {r.status === "failed" && onRetry ? (
                      <button
                        title="Run this search again"
                        onClick={() => onRetry(r.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E4E1D8] px-2 py-0.5 text-[12px] hover:border-emerald-400"
                      >
                        <RotateCcw className="h-3 w-3" /> Retry
                      </button>
                    ) : null}
                  </div>
                </td>
              </tr>
            );
          })}
          {!runs.length ? (
            <tr>
              <td className={`${td} text-[#6B6F7B]`} colSpan={7}>
                No searches.
              </td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </div>
  );
}

function SearchesTab({ onOpenUser }: { onOpenUser: (id: string) => void }) {
  const [status, setStatus] = useState("");
  const [runs, setRuns] = useState<AdminRun[] | null>(null);
  const [msg, setMsg] = useState("");
  const load = useCallback(() => {
    adminApi.runs(status).then((d) => setRuns(d.runs));
  }, [status]);
  useEffect(load, [load]);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {["", "queued", "running", "completed", "failed"].map((s) => (
          <button
            key={s || "all"}
            onClick={() => setStatus(s)}
            className={`rounded-full border px-3 py-1 text-[12.5px] font-semibold ${
              status === s ? "border-emerald-600 bg-emerald-600 text-white" : "border-[#E4E1D8] bg-white text-[#4B4F5C]"
            }`}
          >
            {s || "All"}
          </button>
        ))}
        <button onClick={load} className="ml-auto inline-flex items-center gap-1 text-[12.5px] text-[#4B4F5C]">
          <RefreshCw className="h-3.5 w-3.5" /> Refresh
        </button>
      </div>
      {msg ? <p className="text-[13px] text-emerald-700">{msg}</p> : null}
      {!runs ? (
        <Spinner />
      ) : (
        <RunsTable
          runs={runs}
          onOpenUser={onOpenUser}
          onRetry={(id) =>
            adminApi
              .retryRun(id)
              .then(() => {
                setMsg("Search queued again.");
                load();
              })
              .catch((e: Error) => setMsg(e.message))
          }
        />
      )}
    </div>
  );
}

function PaymentsTable({ payments, onOpenUser }: { payments: AdminPayment[]; onOpenUser?: (id: string) => void }) {
  return (
    <div className={`${card} overflow-x-auto`}>
      <table className="w-full min-w-[760px]">
        <thead className="border-b border-[#E4E1D8] bg-[#FAF9F5]">
          <tr>
            <th className={th}>Account</th>
            <th className={th}>Pack</th>
            <th className={th}>Amount</th>
            <th className={th}>Razorpay</th>
            <th className={th}>When</th>
            <th className={th}>Status</th>
          </tr>
        </thead>
        <tbody>
          {payments.map((p) => (
            <tr key={p.id} className="border-b border-[#F0EEE8] last:border-0">
              <td className={td}>
                {onOpenUser ? (
                  <button className="text-left text-emerald-700 hover:underline" onClick={() => onOpenUser(p.user_id)}>
                    {p.user_email}
                  </button>
                ) : (
                  p.user_email
                )}
              </td>
              <td className={td}>
                {p.pack_id} · {p.credits.toLocaleString()} credits
              </td>
              <td className={td}>
                {p.amount} {p.currency}
                {p.is_test ? <span className="ml-1 rounded bg-amber-50 px-1.5 text-[11px] font-semibold text-amber-700">TEST</span> : null}
              </td>
              <td className={`${td} font-mono text-[11.5px] text-[#6B6F7B]`}>
                {p.razorpay_order_id}
                {p.razorpay_payment_id ? <div>{p.razorpay_payment_id}</div> : null}
              </td>
              <td className={td}>{when(p.paid_at || p.created_at)}</td>
              <td className={td}>
                <StatusPill status={p.status} />
              </td>
            </tr>
          ))}
          {!payments.length ? (
            <tr>
              <td className={`${td} text-[#6B6F7B]`} colSpan={6}>
                No payments yet.
              </td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </div>
  );
}

function PaymentsTab({ onOpenUser }: { onOpenUser: (id: string) => void }) {
  const [payments, setPayments] = useState<AdminPayment[] | null>(null);
  useEffect(() => {
    adminApi.payments().then((d) => setPayments(d.payments));
  }, []);
  return payments ? <PaymentsTable payments={payments} onOpenUser={onOpenUser} /> : <Spinner />;
}

function EventList({ events, onOpenUser }: { events: AdminEvent[]; onOpenUser?: (id: string) => void }) {
  return (
    <div className={`${card} divide-y divide-[#F0EEE8]`}>
      {events.map((e) => (
        <div key={e.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 px-4 py-2.5 text-[13px]">
          <span className="w-24 shrink-0 text-[12px] text-[#6B6F7B]">{when(e.created_at)}</span>
          <span className={`font-semibold ${e.event_type.startsWith("admin_") ? "text-violet-700" : "text-[#111216]"}`}>
            {EVENT_LABELS[e.event_type] || e.event_type}
          </span>
          {e.user_email ? (
            onOpenUser && e.user_id ? (
              <button className="text-emerald-700 hover:underline" onClick={() => onOpenUser(e.user_id!)}>
                {e.user_email}
              </button>
            ) : (
              <span>{e.user_email}</span>
            )
          ) : e.event_type === "search_started" ? (
            <span className="text-[#6B6F7B]">guest</span>
          ) : null}
          <span className="text-[#4B4F5C]">{describe(e)}</span>
          {e.actor_email ? <span className="text-[12px] text-violet-700">by {e.actor_email}</span> : null}
        </div>
      ))}
      {!events.length ? <div className="px-4 py-3 text-[13px] text-[#6B6F7B]">Nothing yet.</div> : null}
    </div>
  );
}

function ActivityTab({ onOpenUser }: { onOpenUser: (id: string) => void }) {
  const [type, setType] = useState("");
  const [events, setEvents] = useState<AdminEvent[] | null>(null);
  useEffect(() => {
    adminApi.activity(type).then((d) => setEvents(d.events));
  }, [type]);
  return (
    <div className="space-y-3">
      <select
        value={type}
        onChange={(e) => {
          setEvents(null);
          setType(e.target.value);
        }}
        className="rounded-xl border border-[#E4E1D8] bg-white px-3 py-2 text-[13px]"
      >
        <option value="">All activity</option>
        {Object.entries(EVENT_LABELS).map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      </select>
      {events ? <EventList events={events} onOpenUser={onOpenUser} /> : <Spinner />}
    </div>
  );
}

function AccountDrawer({ userId, onClose }: { userId: string; onClose: () => void }) {
  const [data, setData] = useState<{ user: AdminAccount; runs: AdminRun[]; payments: AdminPayment[]; activity: AdminEvent[] } | null>(null);
  const [delta, setDelta] = useState("");
  const [reason, setReason] = useState("");
  const [suspendReason, setSuspendReason] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [resetCode, setResetCode] = useState<string | null>(null);

  const load = useCallback(() => {
    adminApi.user(userId).then(setData).catch((e: Error) => setMsg(e.message));
  }, [userId]);
  useEffect(load, [load]);

  async function act(fn: () => Promise<unknown>, done: string) {
    setBusy(true);
    setMsg("");
    try {
      await fn();
      setMsg(done);
      load();
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const u = data?.user;
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/30" onClick={onClose}>
      <aside
        className="h-full w-full max-w-[760px] overflow-y-auto bg-[#FAF9F5] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-emerald-700">Account</div>
            <h2 className="text-[22px] font-extrabold text-[#111216]">{u?.name || "..."}</h2>
            {u ? (
              <p className="text-[13px] text-[#4B4F5C]">
                {u.email} · {u.company || "Independent"} · joined {when(u.created_at)} · last seen {when(u.last_seen_at)}
              </p>
            ) : null}
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-white" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>
        {!data || !u ? (
          <Spinner />
        ) : (
          <div className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-3">
              <Stat label="Credits left" value={u.credits_remaining} hint={`${u.credits_used} used of ${u.credits_total}`} />
              <Stat label="Plan" value={u.plan === "credits" ? "Paid credits" : u.plan === "free_trial" ? "Free" : u.plan} hint={u.billing_status} />
              <div className={`${card} p-4`}>
                <div className="text-[12px] font-medium text-[#6B6F7B]">Status</div>
                <div className="mt-2">
                  <StatusPill status={u.status} />
                </div>
                {u.suspended_reason ? <div className="mt-1 text-[12px] text-rose-700">{u.suspended_reason}</div> : null}
              </div>
            </div>

            {msg ? <p className="rounded-xl bg-white px-3 py-2 text-[13px] text-[#111216]">{msg}</p> : null}

            <div className="grid gap-3 sm:grid-cols-2">
              <form
                className={`${card} space-y-2 p-4`}
                onSubmit={(e) => {
                  e.preventDefault();
                  const n = parseInt(delta, 10);
                  if (!n) return setMsg("Enter a number like 50 or -20.");
                  act(() => adminApi.changeCredits(u.id, n, reason), `Credits changed by ${n > 0 ? "+" : ""}${n}.`).then(() => {
                    setDelta("");
                    setReason("");
                  });
                }}
              >
                <div className="text-[13px] font-bold text-[#111216]">Add or remove credits</div>
                <input
                  value={delta}
                  onChange={(e) => setDelta(e.target.value)}
                  inputMode="numeric"
                  placeholder="50 or -20"
                  className="w-full rounded-lg border border-[#E4E1D8] px-3 py-1.5 text-[13px]"
                />
                <input
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Reason (saved in the log)"
                  className="w-full rounded-lg border border-[#E4E1D8] px-3 py-1.5 text-[13px]"
                />
                <button disabled={busy || reason.trim().length < 3} className="rounded-lg bg-emerald-600 px-3 py-1.5 text-[13px] font-semibold text-white disabled:opacity-40">
                  Save
                </button>
              </form>
              <div className={`${card} space-y-2 p-4 sm:col-span-2`}>
                <div className="text-[13px] font-bold text-[#111216]">Password reset code</div>
                <p className="text-[12px] text-[#6B6F7B]">
                  For a customer who lost their password and recovery key. Only send it as a reply to an email from{" "}
                  {u.email}. It works once, for 24 hours, on the Forgot password page.
                </p>
                {resetCode ? (
                  <div className="rounded-lg bg-[#FAF9F5] px-3 py-2 font-mono text-[18px] font-bold tracking-[0.15em] select-all">
                    {resetCode}
                  </div>
                ) : (
                  <button
                    disabled={busy}
                    onClick={() =>
                      act(async () => {
                        const r = await adminApi.resetCode(u.id);
                        setResetCode(r.code);
                      }, "Reset code created. It is shown once.")
                    }
                    className="rounded-lg border border-[#E4E1D8] px-3 py-1.5 text-[13px] font-semibold hover:border-emerald-400 disabled:opacity-40"
                  >
                    Create a reset code
                  </button>
                )}
              </div>
              <div className={`${card} space-y-2 p-4`}>
                <div className="text-[13px] font-bold text-[#111216]">Access</div>
                {u.status === "active" ? (
                  <>
                    <input
                      value={suspendReason}
                      onChange={(e) => setSuspendReason(e.target.value)}
                      placeholder="Reason, e.g. abuse or chargeback"
                      className="w-full rounded-lg border border-[#E4E1D8] px-3 py-1.5 text-[13px]"
                    />
                    <button
                      disabled={busy || suspendReason.trim().length < 3}
                      onClick={() => act(() => adminApi.changeStatus(u.id, "suspended", suspendReason), "Account suspended.")}
                      className="rounded-lg bg-rose-600 px-3 py-1.5 text-[13px] font-semibold text-white disabled:opacity-40"
                    >
                      Suspend account
                    </button>
                    <p className="text-[12px] text-[#6B6F7B]">They will be signed out and cannot search until reactivated.</p>
                  </>
                ) : (
                  <button
                    disabled={busy}
                    onClick={() => act(() => adminApi.changeStatus(u.id, "active", ""), "Account reactivated.")}
                    className="rounded-lg bg-emerald-600 px-3 py-1.5 text-[13px] font-semibold text-white disabled:opacity-40"
                  >
                    Reactivate account
                  </button>
                )}
              </div>
            </div>

            <section>
              <h3 className="mb-2 text-[14px] font-bold text-[#111216]">Searches ({data.runs.length})</h3>
              <RunsTable runs={data.runs} />
            </section>
            <section>
              <h3 className="mb-2 text-[14px] font-bold text-[#111216]">Payments</h3>
              <PaymentsTable payments={data.payments} />
            </section>
            <section>
              <h3 className="mb-2 text-[14px] font-bold text-[#111216]">Activity</h3>
              <EventList events={data.activity} />
            </section>
          </div>
        )}
      </aside>
    </div>
  );
}

export default function AdminPage() {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [tab, setTab] = useState<Tab>("overview");
  const [openUser, setOpenUser] = useState<string | null>(null);

  useEffect(() => {
    fetchCurrentUser()
      .then((u) => setAllowed(Boolean(u?.is_admin)))
      .catch(() => setAllowed(false));
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF9F5]">
      <TopBar activeTab="home" />
      <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-8 sm:px-6 lg:px-8">
        {allowed === null ? (
          <Spinner />
        ) : !allowed ? (
          <div className={`${card} mx-auto max-w-md p-8 text-center`}>
            <ShieldAlert className="mx-auto h-8 w-8 text-[#6B6F7B]" />
            <h1 className="mt-3 text-[20px] font-bold text-[#111216]">Page not found</h1>
            <p className="mt-1 text-[13.5px] text-[#4B4F5C]">
              <Link href="/" className="text-emerald-700 hover:underline">
                Go to the home page
              </Link>
            </p>
          </div>
        ) : (
          <>
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3 border-b border-[#E4E1D8] pb-4">
              <div>
                <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-violet-700">Super admin</div>
                <h1 className="text-[26px] font-extrabold tracking-[-0.02em] text-[#111216]">Toolyconvert Leads console</h1>
                <p className="text-[13px] text-[#4B4F5C]">Every change you make here, and every customer search you open, is saved in the activity log.</p>
              </div>
            </div>
            <nav className="mb-5 flex flex-wrap gap-1.5">
              {TABS.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={`rounded-xl px-3.5 py-1.5 text-[13px] font-semibold ${
                    tab === t.id ? "bg-[#111216] text-white" : "bg-white text-[#4B4F5C] ring-1 ring-[#E4E1D8] hover:text-[#111216]"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </nav>
            {tab === "overview" && <OverviewTab />}
            {tab === "accounts" && <AccountsTab onOpen={setOpenUser} />}
            {tab === "searches" && <SearchesTab onOpenUser={setOpenUser} />}
            {tab === "payments" && <PaymentsTab onOpenUser={setOpenUser} />}
            {tab === "activity" && <ActivityTab onOpenUser={setOpenUser} />}
            {openUser ? <AccountDrawer userId={openUser} onClose={() => setOpenUser(null)} /> : null}
          </>
        )}
      </main>
    </div>
  );
}

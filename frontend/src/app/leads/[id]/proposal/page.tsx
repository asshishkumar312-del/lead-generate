"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, Loader2, Plus, Printer, X } from "lucide-react";
import { TopBar } from "@/components/TopBar";
import { fetchProposal, patchLead } from "@/lib/api";

interface Draft {
  client: string;
  from: string;
  person: string;
  contact: string;
  logo: string;
  intro: string;
  findings: string[];
  work: { title: string; detail: string; price: string }[];
  currency: string;
  time: string;
  steps: string[];
}

const CURRENCIES = ["USD", "INR", "GBP", "EUR", "AED", "AUD", "CAD", "SGD"];
const BRAND_KEY = "tc_leads_proposal_brand";
const FIELD =
  "mt-1 w-full rounded-lg border border-[#E4E1D8] bg-[#FAF9F5] px-3 py-2.5 text-[16px] text-[#111216] outline-none focus:border-emerald-600 focus:bg-white sm:text-[14.5px]";

function read<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) || "null") as T | null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false; // private window or full storage: the page still works, it just is not remembered
  }
}

export default function ProposalPage() {
  const { id } = useParams<{ id: string }>();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const key = `tc_leads_proposal_${id}`;

  useEffect(() => {
    fetchProposal(id)
      .then((p) => {
        const brand = read<Partial<Draft>>(BRAND_KEY) ?? {};
        setDraft(
          read<Draft>(key) ?? {
            client: p.contact_name ? `${p.contact_name}, ${p.business_name}` : p.business_name,
            from: brand.from || p.sender_company,
            person: brand.person || p.sender_name,
            contact: brand.contact || "",
            logo: brand.logo || "",
            intro: p.intro,
            findings: p.findings.map((f) => `${f.title}. ${f.why}`),
            work: p.work.map((w) => ({ ...w, price: "" })),
            currency: brand.currency || "USD",
            time: "",
            steps: p.next_steps,
          }
        );
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Could not open this proposal."));
  }, [id, key]);

  function set(changes: Partial<Draft>) {
    if (!draft) return;
    const next = { ...draft, ...changes };
    setDraft(next);
    const { from, person, contact, logo, currency } = next;
    const saved = write(key, next) && write(BRAND_KEY, { from, person, contact, logo, currency });
    setNote(saved ? "Saved on this device." : "This browser is not saving changes. Save the PDF before you leave.");
  }

  function addLogo(file: File | undefined) {
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 300_000) {
      return setNote("Please choose a PNG, JPG or WebP logo under 300 KB.");
    }
    const reader = new FileReader();
    reader.onload = () => set({ logo: String(reader.result) });
    reader.readAsDataURL(file);
  }

  async function markSent() {
    try {
      await patchLead(id, { status: "proposal" });
      setNote("This business is now at the stage Proposal sent.");
    } catch (err) {
      setNote(err instanceof Error ? err.message : "The stage was not saved. Please try again.");
    }
  }

  const priced = draft?.work.filter((w) => Number(w.price) > 0) ?? [];
  const money = (n: number) =>
    new Intl.NumberFormat(undefined, { style: "currency", currency: draft?.currency || "USD", maximumFractionDigits: 2, minimumFractionDigits: 0 }).format(n);

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF9F5] print:block print:min-h-0 print:bg-white">
      <div className="contents print:hidden">
        <TopBar activeTab="detail" />
      </div>
      <main className="mx-auto w-full max-w-[1240px] flex-1 px-4 py-6 sm:px-6 lg:px-8 print:max-w-none print:p-0">
        <div className="print:hidden">
          <Link href={`/leads/${id}`} className="inline-flex min-h-11 items-center gap-1.5 text-[14px] font-semibold text-[#4B4F5C] hover:text-[#111216]">
            <ArrowLeft className="h-4 w-4" />
            Back to the business
          </Link>
        </div>
        {error ? (
          <p className="paper-card rounded-2xl p-6 text-[15px] text-rose-700">{error}</p>
        ) : !draft ? (
          <p className="flex items-center justify-center py-24 text-[14px] text-[#4B4F5C]">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-emerald-700" />
            Writing a first draft...
          </p>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] print:block">
            <section className="space-y-4 print:hidden">
              <div>
                <h1 className="text-[26px] font-extrabold tracking-[-0.02em] text-[#111216]">Make a proposal</h1>
                <p className="mt-1 text-[14.5px] text-[#4B4F5C]">
                  We filled this in from what the search found. Read it, fix anything that is not right, and add your prices.
                </p>
              </div>
              <div className="paper-card grid gap-3 rounded-2xl p-4 sm:grid-cols-2">
                <Field label="Prepared for" value={draft.client} onChange={(client) => set({ client })} wide />
                <Field label="Your business" value={draft.from} onChange={(from) => set({ from })} />
                <Field label="Your name" value={draft.person} onChange={(person) => set({ person })} />
                <Field label="Your phone or email" value={draft.contact} onChange={(contact) => set({ contact })} wide />
                <label className="block text-[13.5px] font-medium text-[#4B4F5C] sm:col-span-2">
                  Your logo
                  <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => addLogo(e.target.files?.[0])} className="mt-1 block w-full text-[14px] file:mr-3 file:min-h-11 file:rounded-lg file:border file:border-solid file:border-[#E4E1D8] file:bg-[#FAF9F5] file:px-3 file:font-semibold" />
                </label>
                {draft.logo ? (
                  <button type="button" onClick={() => set({ logo: "" })} className="min-h-11 text-left text-[14px] font-semibold text-[#111216] underline">
                    Remove logo
                  </button>
                ) : null}
              </div>
              <div className="paper-card space-y-3 rounded-2xl p-4">
                <Field label="First lines" value={draft.intro} onChange={(intro) => set({ intro })} rows={3} />
                <p className="text-[13.5px] font-medium text-[#4B4F5C]">What you noticed</p>
                {draft.findings.map((f, i) => (
                  <Row key={i} onRemove={() => set({ findings: draft.findings.filter((_, n) => n !== i) })} what={`finding ${i + 1}`}>
                    <textarea rows={3} aria-label={`Finding ${i + 1}`} value={f} onChange={(e) => set({ findings: draft.findings.map((x, n) => (n === i ? e.target.value : x)) })} className={FIELD} />
                  </Row>
                ))}
                <Add onClick={() => set({ findings: [...draft.findings, ""] })}>Add something you noticed</Add>
              </div>
              <div className="paper-card space-y-3 rounded-2xl p-4">
                <div className="flex items-end justify-between gap-3">
                  <p className="text-[13.5px] font-medium text-[#4B4F5C]">Work and prices</p>
                  <select aria-label="Currency" value={draft.currency} onChange={(e) => set({ currency: e.target.value })} className="h-11 rounded-lg border border-[#E4E1D8] bg-[#FAF9F5] px-2.5 text-[16px] sm:text-[14px]">
                    {CURRENCIES.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </div>
                {draft.work.map((w, i) => {
                  const edit = (change: Partial<Draft["work"][number]>) => set({ work: draft.work.map((x, n) => (n === i ? { ...x, ...change } : x)) });
                  return (
                    <Row key={i} onRemove={() => set({ work: draft.work.filter((_, n) => n !== i) })} what={`work ${i + 1}`}>
                      <input aria-label={`Work ${i + 1}`} value={w.title} onChange={(e) => edit({ title: e.target.value })} className={`${FIELD} font-semibold`} />
                      <textarea rows={2} aria-label={`Details of work ${i + 1}`} value={w.detail} onChange={(e) => edit({ detail: e.target.value })} className={FIELD} />
                      <input type="number" min="0" inputMode="decimal" aria-label={`Price of work ${i + 1}`} placeholder="Price (optional)" value={w.price} onChange={(e) => edit({ price: e.target.value })} className={FIELD} />
                    </Row>
                  );
                })}
                <Add onClick={() => set({ work: [...draft.work, { title: "", detail: "", price: "" }] })}>Add more work</Add>
                <Field label="How long it takes" value={draft.time} onChange={(time) => set({ time })} placeholder="For example: 2 weeks from the start date" />
                <Field label="Next steps, one per line" value={draft.steps.join("\n")} onChange={(v) => set({ steps: v.split("\n") })} rows={4} />
              </div>
            </section>

            <section className="min-w-0">
              <div className="mb-3 flex flex-wrap items-center gap-2 print:hidden">
                <button type="button" onClick={() => window.print()} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-700 px-4 text-[14.5px] font-bold text-white hover:bg-emerald-800">
                  <Printer className="h-4 w-4" />
                  Print or save as PDF
                </button>
                <button type="button" onClick={markSent} className="min-h-11 rounded-xl border border-[#D5D1C5] bg-white px-4 text-[14.5px] font-semibold text-[#111216] hover:border-[#111216]">
                  Mark as sent
                </button>
                <p role="status" className="w-full text-[13.5px] text-[#4B4F5C]">
                  {note || "To get a PDF, choose Save as PDF in the print window."}
                </p>
              </div>
              <article className="rounded-2xl border border-[#E4E1D8] bg-white p-6 text-[15px] leading-relaxed text-[#272A34] sm:p-10 lg:sticky lg:top-24 print:static print:rounded-none print:border-0 print:p-0">
                <header className="flex items-start justify-between gap-6 border-b-2 border-[#111216] pb-5">
                  <div className="min-w-0">
                    <p className="text-[14px] text-[#4B4F5C]">Proposal for</p>
                    <h2 className="text-[24px] font-extrabold leading-tight tracking-[-0.02em] text-[#111216]">{draft.client}</h2>
                    <p className="mt-2 text-[14px]">
                      {[draft.person, draft.from].filter(Boolean).join(", ")}
                      {draft.contact ? <span className="block">{draft.contact}</span> : null}
                    </p>
                  </div>
                  {/* eslint-disable-next-line @next/next/no-img-element -- the customer's own file, kept on this device */}
                  {draft.logo ? <img src={draft.logo} alt={`${draft.from || "Your"} logo`} className="max-h-16 max-w-[140px] object-contain" /> : null}
                </header>
                <p className="mt-5 whitespace-pre-line">{draft.intro}</p>
                {draft.findings.some((f) => f.trim()) ? (
                  <>
                    <h3 className="mt-6 text-[18px] font-bold text-[#111216]">What I noticed</h3>
                    <ul className="mt-2 list-disc space-y-1.5 pl-5">
                      {draft.findings.filter((f) => f.trim()).map((f, i) => (
                        <li key={i}>{f}</li>
                      ))}
                    </ul>
                  </>
                ) : null}
                <h3 className="mt-6 text-[18px] font-bold text-[#111216]">What I suggest</h3>
                <ul className="mt-2 divide-y divide-[#E4E1D8] border-y border-[#E4E1D8]">
                  {draft.work.filter((w) => w.title.trim()).map((w, i) => (
                    <li key={i} className="flex justify-between gap-5 py-3 [break-inside:avoid]">
                      <span className="min-w-0">
                        <strong className="block text-[#111216]">{w.title}</strong>
                        {w.detail}
                      </span>
                      {Number(w.price) > 0 ? <span className="shrink-0 font-semibold tabular-nums text-[#111216]">{money(Number(w.price))}</span> : null}
                    </li>
                  ))}
                </ul>
                {priced.length > 1 ? (
                  <p className="mt-3 flex justify-between text-[17px] font-bold text-[#111216]">
                    Total <span className="tabular-nums">{money(priced.reduce((n, w) => n + Number(w.price), 0))}</span>
                  </p>
                ) : null}
                {draft.time.trim() ? <p className="mt-3">Time needed: {draft.time}</p> : null}
                {draft.steps.some((s) => s.trim()) ? (
                  <>
                    <h3 className="mt-6 text-[18px] font-bold text-[#111216]">Next steps</h3>
                    <ol className="mt-2 list-decimal space-y-1 pl-5">
                      {draft.steps.filter((s) => s.trim()).map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ol>
                  </>
                ) : null}
              </article>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}

function Field({ label, value, onChange, rows, wide, placeholder }: { label: string; value: string; onChange: (v: string) => void; rows?: number; wide?: boolean; placeholder?: string }) {
  return (
    <label className={`block text-[13.5px] font-medium text-[#4B4F5C] ${wide ? "sm:col-span-2" : ""}`}>
      {label}
      {rows ? (
        <textarea rows={rows} value={value} onChange={(e) => onChange(e.target.value)} className={FIELD} />
      ) : (
        <input value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className={FIELD} />
      )}
    </label>
  );
}

function Row({ children, onRemove, what }: { children: React.ReactNode; onRemove: () => void; what: string }) {
  return (
    <div className="flex gap-1 border-b border-[#ECE9E0] pb-3">
      <div className="min-w-0 flex-1">{children}</div>
      <button type="button" onClick={onRemove} aria-label={`Remove ${what}`} className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-[#5F6472] hover:bg-[#F3F1EA] hover:text-[#111216]">
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

function Add({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="inline-flex min-h-11 items-center gap-1.5 text-[14px] font-semibold text-emerald-800">
      <Plus className="h-4 w-4" />
      {children}
    </button>
  );
}

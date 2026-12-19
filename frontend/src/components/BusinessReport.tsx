import { Check, CircleHelp, X } from "lucide-react";
import type { LeadAnalysis, LeadProblem, LeadRecord, PeerCounts } from "@/lib/types";

const day = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "";

function Mark({ ok }: { ok: boolean | null }) {
  if (ok === null) return <CircleHelp className="mt-0.5 h-4 w-4 shrink-0 text-[#5F6472]" aria-label="Not known" />;
  return ok ? (
    <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-label="Yes" />
  ) : (
    <X className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" aria-label="No" />
  );
}

function ContactLine({ value, info }: { value: string; info: LeadAnalysis["contacts"]["phone"] }) {
  if (!info) return null;
  return (
    <li className="flex gap-2">
      <Mark ok={info.ok} />
      <span className="min-w-0">
        <span className="break-all font-semibold text-[#111216]">{value}</span>
        <span className="block text-[13px]">
          {info.label}
          {info.source ? `, found on ${info.source}` : ""}
        </span>
      </span>
    </li>
  );
}

/** The biggest problems come first; the rest open on request so the message stays close. */
const FIRST = 3;

function Problems({ items }: { items: LeadProblem[] }) {
  return (
    <ul className="mt-1 divide-y divide-[#ECE9E0]">
      {items.map((p) => (
        <li key={p.key} className="py-2.5">
          <p className="flex items-start gap-2 text-[14.5px] font-semibold text-[#111216]">
            <span
              aria-hidden="true"
              className={`mt-[7px] h-2 w-2 shrink-0 rounded-full ${p.level === "big" ? "bg-rose-600" : "bg-amber-500"}`}
            />
            {p.title}
          </p>
          <p className="ml-4 mt-0.5 text-[13.5px] leading-relaxed text-[#4B4F5C]">{p.why}</p>
          <p className="ml-4 mt-0.5 text-[13.5px] font-medium text-emerald-800">You could offer: {p.offer}</p>
        </li>
      ))}
    </ul>
  );
}

const SITE_TEXT: Record<string, string> = {
  none: "No website is listed, so there was nothing to check.",
  unreachable: "The website did not open for us. It may be down, or it may block automatic visits.",
  not_checked: "This website has not been checked yet. Press Check again under Contact details.",
};

/** Problems, website check, contact check and how the score adds up. */
export function BusinessReport({ lead, analysis, peers }: { lead: LeadRecord; analysis: LeadAnalysis; peers?: PeerCounts }) {
  const { problems, website, contacts, score_parts } = analysis;
  const sum = (group: string) => score_parts.filter((p) => p.group === group).reduce((n, p) => n + p.points, 0);
  const others = peers && peers.total > 2 ? peers : null;

  return (
    <div className="space-y-3">
      <section className="rounded-xl border border-[#E4E1D8] bg-white p-4">
        <h3 className="text-[16px] font-bold text-[#111216]">What you could sell them</h3>
        {problems.length === 0 ? (
          <p className="mt-1.5 text-[14px] text-[#4B4F5C]">
            {website.state === "not_checked"
              ? SITE_TEXT.not_checked
              : "We found nothing obvious to fix. Ask what they want to improve next."}
          </p>
        ) : (
          <>
            <Problems items={problems.slice(0, FIRST)} />
            {problems.length > FIRST ? (
              <details className="border-t border-[#ECE9E0] [&[open]>summary]:hidden">
                <summary className="flex min-h-11 cursor-pointer items-center text-[14px] font-semibold text-[#111216] underline underline-offset-2">
                  Show {problems.length - FIRST} more
                </summary>
                <Problems items={problems.slice(FIRST)} />
              </details>
            ) : null}
          </>
        )}
      </section>

      <div className="grid gap-3 sm:grid-cols-2">
        <section className="rounded-xl border border-[#E4E1D8] bg-white p-4">
          <h3 className="text-[15px] font-bold text-[#111216]">Website check</h3>
          {website.state === "checked" ? (
            <ul className="mt-2 space-y-1.5 text-[13.5px] text-[#4B4F5C]">
              {website.checks.map((c) => (
                <li key={c.label} className="flex gap-2">
                  <Mark ok={c.ok} />
                  {c.label}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-[13.5px] text-[#4B4F5C]">{SITE_TEXT[website.state]}</p>
          )}
          {website.platform ? <p className="mt-2 text-[13px] text-[#5F6472]">Built with {website.platform}</p> : null}
          {website.checked_at ? (
            <p className="mt-2 text-[13px] text-[#5F6472]">First page only, checked {day(website.checked_at)}</p>
          ) : null}
        </section>

        <section className="rounded-xl border border-[#E4E1D8] bg-white p-4">
          <h3 className="text-[15px] font-bold text-[#111216]">Contact check</h3>
          {contacts.phone || contacts.email ? (
            <ul className="mt-2 space-y-2 text-[13.5px] text-[#4B4F5C]">
              <ContactLine value={lead.phone} info={contacts.phone} />
              <ContactLine value={lead.email} info={contacts.email} />
            </ul>
          ) : (
            <p className="mt-2 text-[13.5px] text-[#4B4F5C]">No phone or email is public.</p>
          )}
          <p className="mt-2 text-[13px] text-[#5F6472]">
            {contacts.checked_at ? `Last checked ${day(contacts.checked_at)}. ` : ""}We check the format and the email
            domain. We do not call or write to them.
          </p>
        </section>
      </div>

      <details className="rounded-xl border border-[#E4E1D8] bg-white p-4 [&[open]_summary]:mb-2">
        <summary className="-m-2 flex min-h-11 cursor-pointer items-center p-2 text-[15px] font-bold text-[#111216]">
          Why {lead.lead_score} out of 100?
        </summary>
        {score_parts.length ? (
          <div className="grid gap-4 sm:grid-cols-2">
            {(
              [
                ["reach", "Easy to reach"],
                ["need", "Something to fix"],
              ] as const
            ).map(([group, title]) => (
              <div key={group}>
                <p className="flex justify-between text-[14px] font-semibold text-[#111216]">
                  {title}
                  <span className="tabular-nums">{sum(group)} of 50</span>
                </p>
                <ul className="mt-1.5 space-y-1 text-[13.5px] text-[#4B4F5C]">
                  {score_parts
                    .filter((p) => p.group === group)
                    .map((p) => (
                      <li key={p.label} className="flex justify-between gap-3">
                        {p.label}
                        <span className="shrink-0 tabular-nums">+{p.points}</span>
                      </li>
                    ))}
                </ul>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-[13.5px] text-[#4B4F5C]">
            This business changed after it was scored, or was scored before we showed the details.
            {lead.website ? " Press Check again under Contact details to score it again." : ""}
          </p>
        )}
      </details>

      {others ? (
        <section className="rounded-xl border border-[#E4E1D8] bg-white p-4">
          <h3 className="text-[15px] font-bold text-[#111216]">Compared with the others in this list</h3>
          <ul className="mt-2 space-y-1.5 text-[13.5px] text-[#4B4F5C]">
            <li>
              {others.with_website} of {others.total} have a website. This one {lead.website ? "does too" : "does not"}.
            </li>
            <li>
              {others.with_social} of {others.total} link a social page. This one{" "}
              {lead.instagram || lead.facebook || lead.linkedin ? "does too" : "does not"}.
            </li>
            {others.sites_checked ? (
              <li>
                Of {others.sites_checked} websites we could open, {others.mobile_ready} are set up for phones and{" "}
                {others.with_booking} show booking or ordering.
              </li>
            ) : null}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

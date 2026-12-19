import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { CONTACT_EMAIL, Logo, PARENT_SITE, STUDIO_URL } from "./Brand";

const parent = PARENT_SITE.url;

const GROUPS: { id: string; title: string; links: { href: string; label: string; external?: boolean }[] }[] = [
  {
    id: "footer-product",
    title: "Leads",
    links: [
      { href: "/workspace", label: "Find leads" },
      { href: "/runs", label: "Saved lists" },
      { href: "/follow-ups", label: "Follow-ups" },
      { href: "/watches", label: "Lead Watch" },
      { href: "/features", label: "Features" },
      { href: "/pricing", label: "Pricing" },
      { href: "/account", label: "Account" },
    ],
  },
  {
    id: "footer-family",
    title: "More from Toolyconvert",
    links: [
      { href: parent, label: "Free online tools", external: true },
      { href: STUDIO_URL, label: "Toolyconvert Studio (SEO checks)", external: true },
      { href: `${parent}/articles`, label: "Articles", external: true },
    ],
  },
  {
    id: "footer-company",
    title: "Help",
    links: [
      { href: "/help", label: "Help and questions" },
      { href: "/contact", label: "Contact" },
      { href: "/remove-business", label: "Remove your business" },
      { href: `${parent}/about`, label: "About us", external: true },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="print:hidden border-t border-[#E4E1D8] bg-[#FAF9F5]">
      <div className="mx-auto grid max-w-[1320px] grid-cols-2 gap-x-6 gap-y-9 px-4 py-10 sm:px-6 md:gap-10 md:py-12 [&>div:first-child]:col-span-2 md:[&>div:first-child]:col-span-1 md:grid-cols-[1.4fr_repeat(3,1fr)] lg:px-8">
        <div>
          <Link href="/" className="inline-flex items-center gap-2" aria-label="Toolyconvert Leads home">
            <Logo className="h-7 w-7" />
            <span className="text-[15px] font-bold tracking-[-0.02em] text-[#111216]">
              Toolyconvert <span className="text-emerald-700">Leads</span>
            </span>
          </Link>
          <p className="mt-3 max-w-sm text-[14px] leading-relaxed text-[#4B4F5C]">
            Find local businesses that need what you sell, with public phone numbers, emails and ready-to-send
            messages. A product of{" "}
            <a href={parent} className="font-semibold text-[#111216] underline-offset-2 hover:underline">
              {PARENT_SITE.name}
            </a>
            .
          </p>
          <p className="mt-3 text-[13px] text-[#4B4F5C]">
            Questions?{" "}
            <a href={`mailto:${CONTACT_EMAIL}`} className="font-medium text-emerald-700 hover:underline">
              {CONTACT_EMAIL}
            </a>
          </p>
        </div>
        {GROUPS.map((group) => (
          <nav key={group.id} aria-labelledby={group.id}>
            <p id={group.id} className="text-[13px] font-semibold text-[#5F6472]">
              {group.title}
            </p>
            <ul className="mt-3 space-y-2 text-[14px]">
              {group.links.map((link) => (
                <li key={link.href}>
                  {link.external ? (
                    <a href={link.href} className="inline-flex items-center gap-1 text-[#4B4F5C] hover:text-[#111216]">
                      {link.label}
                      <ArrowUpRight className="h-3 w-3 shrink-0" aria-hidden="true" />
                    </a>
                  ) : (
                    <Link href={link.href} className="text-[#4B4F5C] hover:text-[#111216]">
                      {link.label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-[#E4E1D8]">
        <div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-3 px-4 py-5 text-[13px] text-[#5F6472] sm:px-6 lg:px-8">
          <p>© {new Date().getFullYear()} Toolyconvert. All rights reserved.</p>
          <nav aria-label="Legal" className="-my-2 flex gap-5 [&_a]:py-2">
            <Link href="/privacy" className="hover:text-[#111216]">Privacy</Link>
            <Link href="/terms" className="hover:text-[#111216]">Terms</Link>
            <Link href="/refunds" className="hover:text-[#111216]">Refunds</Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}

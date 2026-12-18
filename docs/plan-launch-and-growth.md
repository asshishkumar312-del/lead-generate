# Toolyconvert Leads: launch and growth plan

Written 2026-12-18. Status: **live at leads.toolyconvert.com since 2026-12-19 (hidden from Google, payments not configured). See docs/deployment.md.**
Decisions for the owner are marked **D1..D8** (my recommendation first).

## 1. What was done locally (2026-12-18)

| Area | Done |
| --- | --- |
| Database | MySQL 8.4 in Docker project `tcleadgen` on 127.0.0.1:3408, same pattern as Studio: separate app user (data only) and migrate user (schema), Alembic migrations in `backend/migrations`, snake_case tables, internal BIGINT ids + public UUIDs, DATETIME(3) UTC, named indexes and foreign keys. SQLite is kept only as a no-setup fallback. |
| Tables | `users`, `search_runs`, `leads`, `outreach_events`, `guest_trials`, `payment_orders`, `billing_events` |
| Guest | 1 free search per visitor (IP stored only as an HMAC), up to 10 businesses, top 3 shown in full. |
| Free account | 25 free credits; up to 20 businesses per search, top 5 shown in full. |
| Payments | Razorpay one-time credit packs (Orders API + Checkout + signed callback + webhook, credits added exactly once). Same Razorpay account as Studio; test keys locally. |
| Prices | Starter 200 credits ₹199 / $5 · Growth 600 credits ₹499 / $12 · Agency 1,500 credits ₹999 / $25. 1 credit = 1 business revealed; credits never expire. |
| Branding | Name "Toolyconvert Leads", Toolyconvert four-square logo and favicon (same files as Studio), shared footer linking toolyconvert.com and Studio, refunds page (draft). |
| Security fixes | Anyone could give themselves any plan or credits (`select-plan`, `grant-credits`) - now off unless `BILLING_DEV_GRANTS=1`. Any visitor could open, edit or export other users' leads - now owner-only. "Download sample Excel" exported a real customer's leads - now always the fixed sample. Deep scan and Excel export were not actually limited by plan - now they need a pack. |
| Honest copy | Removed claims that did not exist (multi-city searches, teams, unlimited lists, "verified" phones/emails, monthly plans), and three made-up customer testimonials. |
| Scraper fix | "Skip businesses I already have" used every customer's leads, so one customer's searches hid results from the next. Now per account. |

Tests run: a storage smoke test (MySQL and SQLite) and an end-to-end API test (guest limit, free credits, access between accounts, test-mode Razorpay order, signature check, webhook replay, USD order). All pass. In the browser: pricing page, footer, favicon, the guest free search (real Pune data), sign-up and opening Razorpay test checkout. **Not done:** a full test payment inside the Razorpay window (the built-in browser cannot click inside it; please do one with a Razorpay test card).

## 2. Release blockers

Fixed locally on 2026-12-18 (tested, not deployed):

1. **SSRF guard** (`backend/safe_http.py`, tests in `backend/tests`). Every website the crawler opens goes through a client that resolves DNS and connects only to the checked public address, so DNS rebinding can't swap one in. Each redirect hop is re-checked. It refuses private, loopback, link-local/metadata, CGNAT and IPv6 translation ranges, ports other than 80/443, internal host names and credentials in URLs, and allows at most 2 MB per page. `CRAWLER_DENY_IPS` blocks the VPS's own IP. Contact and about sub-pages are only followed on the business's own domain.
2. **Map-service limits and caching** (`backend/map_services.py`). One request slot per service is booked in MySQL (`rate_slots`), so the API and every worker together stay at most 1/s for Nominatim, 1/s for Photon and one Overpass query every 2 s. Answers are cached in `http_cache`: geocodes for 30 days, listings for 6 hours. Repeat searches are instant and cost the map services nothing.
3. **Search worker** (`backend/worker.py`, migration 0002). The API only queues a search. The worker claims it with `FOR UPDATE SKIP LOCKED`, keeps a lock lease with a heartbeat, retries once after a crash and then marks the search failed with no charge. Visitors see their place in line. Run it as the `leads-worker` systemd unit.
4. **Rate limits** (`backend/ratelimit.py`): login 10 per 10 min per IP and per email, register 5/h, search 12/h, geocode 30/min, orders 20/h, deep scan 60/h. Also add nginx `limit_req` in production.

Still open:

5. Production secrets: `AUTH_SECRET`, `IP_HASH_SECRET`, live Razorpay keys, a new webhook secret, `ADMIN_EMAILS`, `TRUST_PROXY=1`, `CRAWLER_DENY_IPS=200.97.166.50`, `NEXT_PUBLIC_SITE_URL`.
6. **Password recovery without email (2026-12-18, owner's choice: no Brevo for now)** (migration 0005):
   - **Recovery key:** 20 characters (100 bits), shown once at sign-up with Copy and Download. Only a keyed hash is stored. `/forgot-password` takes email + key + new password. A used key is replaced by a new one, also shown once. Signed-in users can make a new key on the account page (with their current password). Older accounts with no key see a highlighted card there.
   - **Code from support:** a customer who lost both the password and the key emails support@toolyconvert.com from the account's address. An admin clicks "Create a reset code" in the account panel of `/admin`: 8 digits, 24 hours, one use, 5 tries, logged. The customer enters it on `/forgot-password` under "Code from support".
   - Every reset signs out every other device (token version).
   - The email-code features stay in the code, switched off (`MAIL_TRANSPORT=disabled`). The login page, the confirm-email banner and the email option on `/forgot-password` are hidden automatically. Email confirmation is not enforced while email is off, so nobody gets stuck. Turning on Brevo later (a second account just for Leads, sender `no-reply@leads.toolyconvert.com`, `MAIL_DAILY_CAP=250`) is only env changes.
   - Trade-off while email is off: free credits can be farmed with fake email addresses. The per-IP sign-up limit (5 an hour) and the admin console (activity log, suspend) are the defence for now.
   - Still open: tokens live in localStorage. Studio's httpOnly session cookie would be safer later.

## 2b. Super admin console (built 2026-12-18)

`/admin`, open only to accounts whose email is in `ADMIN_EMAILS`; everyone else gets "not found". Tabs:
- **Overview:** live revenue (test payments not counted), sign-ups, active users, guest searches, failed searches, queue, credits.
- **Accounts:** search accounts. The account panel shows searches, payments and activity, and lets an admin add or remove credits (a reason is required) and suspend or reactivate the account.
- **Searches:** all searches, filterable by status. Failed ones can be retried.
- **Payments.**
- **Activity log:** sign-ups, sign-ins, wrong passwords, searches, exports, payments.

Every admin action is logged with the admin's email, and so is every time an admin opens a customer's search. Admins never see passwords and cannot sign in as a customer. This is what keeps watching accounts acceptable to customers; say it in the privacy policy.

## 2c. SEO (done 2026-12-18)

- Each page has its own title, description and canonical URL.
- Share image at `/opengraph-image`, plus Twitter card tags.
- Structured data on the home page: Organization, SoftwareApplication with offers, and FAQPage.
- `robots.txt` and `sitemap.xml` are in place. Private pages (workspace, account, login, runs, leads, admin) are noindex.
- FAQ answers were corrected: no "runs in your browser" claim, deep scan and Excel are paid features, new FAQs on the data source and on credits.

Next, for growth:
- City × niche landing pages (e.g. "dentist leads in Pune") built from real anonymised counts in the cache, with thin-content guards.
- Links from toolyconvert.com's footer and tools.
- Add the site to Search Console in the daily indexing routine.
- A short how-to video for the YouTube channel.

## 3. Deployment, same model as Studio (needs approval)

- **D1 Address:** `leads.toolyconvert.com` (recommended), with `www.leads` redirecting to it. DNS A records in hPanel → 200.97.166.50, one Let's Encrypt certificate.
- **D2 Code location:** the repo is on `asshishkumar312-del`. GitHub Actions secrets and a deploy key need admin rights there. Recommended: a private copy under your `hemantadhikari` account as the release source (like Studio), and keep the other repo for collaboration.
- **D3 Server:** the same Hostinger KVM 1 as Studio (recommended for launch). It has 1 vCPU and about 1.8 GB free. Leads adds a Python API (~80 MB), a Next.js server (~150 MB) and a worker (~100 MB while crawling). Cap the worker at 1-2 jobs. Move to its own VPS if CPU stays high.
- Layout on the server (mirrors Studio):
  - Linux user `leads`, folder `/srv/toolyconvert-leads/{releases,shared,current}`, never inside `/root/pdf-tools-web`.
  - systemd units `leads-api` (uvicorn on 127.0.0.1:4200), `leads-web` (Next.js on 127.0.0.1:4201) and `leads-worker`. The worker gets the same network sandbox as Studio's.
  - MySQL: the existing 8.4 server, a new database `leadgen` and users `leadgen_app`@localhost and `leadgen_migrate`@localhost. Migrations run on release with the migrate user, plus the caching_sha2 warm-up Studio needed.
  - nginx server block → 4201 for pages, `/api/` → 4200. The hPanel firewall stays 22/80/443 only.
  - Release: a manual GitHub Actions workflow builds the Next.js app, packs the Python app with a lockfile, uploads, activates and health-checks it, the same as Studio's `release.yml`. Backups join the off-server pull you still need to set up for Studio.
- **D4 Razorpay:** the same account. Add the new site and webhook URL `https://leads.toolyconvert.com/api/billing/webhook` (events `payment.captured`, `order.paid`, `payment.failed`). Razorpay may ask to review the new website, so do this early.

## 4. Making the scraper the main selling point

Your promise is fresh, live business data, so every buyer finds new clients. Suggested in order of impact:

1. **Saved searches that re-crawl on a schedule ("Lead Watch").** The user saves "Cafes in Pune, 5 km". The worker re-runs it weekly (or daily on bigger packs) and emails "12 new businesses found". It charges credits only for businesses the user has never seen. This is the feature that brings buyers back.
2. **Re-check existing leads.** Every 30 days, re-crawl stored leads: is the website still up, have the phone or email changed, is the business closed (OSM `disused:`/removed)? Show "Checked 3 days ago" on each lead. Stale data is the main complaint about lead tools.
3. **Better coverage.** OpenStreetMap is thin on phones and emails in India. Options (D6):
   - (a) Stay on OSM plus website scanning. Free, but fewer leads per search.
   - (b) Add the Google Places API as a paid source. Best coverage, but its terms limit storing data, so it has to be fetched live and billed per lookup.
   - (c) Add JustDial/IndiaMART-style directories. Scraping these is against their terms, and I advise against it.
   - Recommended: (a) now, and test (b) on paid packs after launch.
4. **Faster searches.** Cache geocoding per city, query Overpass once per category and area (cached for a few hours), scan websites with a bounded pool (already async), and stream leads to the screen as they are found instead of waiting for the end.
5. **Quality score buyers can trust.** "Has phone + email + WhatsApp", "No website" (hot lead for web agencies), "No online booking". Show these as filters, and let buyers sort by "most likely to need my offer".
6. **Email checking before reveal.** A cheap MX/syntax check so we never charge a credit for a business with no way to contact it (or refund that credit automatically).
7. **Outreach that works from the app.** WhatsApp click-to-chat already exists. Add sending email from the user's own Gmail via OAuth (not our server, for deliverability and compliance) and automatic follow-up reminders.
8. **Bulk and agency features** (later, once used): multi-city search in one go, team seats, CRM export (HubSpot, Zoho, Google Sheets).

## 5. Pricing (D5)

Launch prices as built, shown in dollars by default (as on Studio): $5 / $12 / $25, or ₹199 / ₹499 / ₹999. That is about ₹0.67 to ₹1 per business, well below Apollo or Lusha per contact. Once Lead Watch exists, add a small monthly plan that includes weekly re-crawls (for example ₹299/month), reusing Studio's subscription code.

## 6. Other decisions

- **D7 Name:** "Toolyconvert Leads" (as built), or another name.
- **D8 Refund policy:** the draft at `/refunds` offers a full refund within 7 days if no credits from the pack were used. Please approve or change it.

## Lead Watch (built 2026-12-18, migration 0006)

A finished search can become a watch: "Watch this search" on the search page, managed at `/watches`.

- **How it works:** the worker checks for due watches every minute (`WATCH_POLL_SECONDS`, default 60). It queues the same search with "skip businesses this account already has" turned on. Only new businesses are saved, and the user pays 1 credit per new lead, capped by the watch's "max per check" (5 to 50, or 100 by API). A check that finds nothing costs nothing.
- **Schedules:** every day, every 3 days or every week. "Check now" is allowed once every 6 hours (`WATCH_RUN_NOW_COOLDOWN`), because map listings are cached for 6 hours and an earlier check would only see the same places.
- **Limits:** the free trial gets 1 active watch and paid accounts get 20. When credits run out, the watch pauses itself with a reason and does not search. Resuming needs credits.
- **Finding new places:** when skipping known businesses, the map query pulls that many more results (up to 500), so new businesses still fit after the known ones are removed.
- **In the app:** a "N new" badge on the Lead Watch nav item and on each watch, "See N new" (which clears the badge), past checks, and a hint after 3 empty checks in a row. Admin overview gets `watches` counts (active, total, new leads).
- **Not built yet:**
  - re-checking contact details of leads the user already has (phone or email changes)
  - email alerts (there is no email while Brevo is off)
  - a weekly digest

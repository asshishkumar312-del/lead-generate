# Deployment: https://leads.toolyconvert.com

Live since 2026-12-19 on the Hostinger VPS (200.97.166.50), next to toolyconvert.com and Studio.

- Code: `/srv/toolyconvert-leads/releases/<version>`, `current` points at the live one. Linux user `leads`.
- Services: `leads-api` (127.0.0.1:4200), `leads-web` (127.0.0.1:4201), `leads-worker`, `leads-backup.timer` (03:00 IST).
- Database: `leadgen` on the shared MySQL 8.4, users `leadgen_app`, `leadgen_migrate`, `leadgen_backup`.
- Settings: `/srv/toolyconvert-leads/shared/.env` (secrets were generated on the server).
- Backups: `/srv/toolyconvert-leads/backups`, kept 30 days, plus one before every release. They are on the same server only.

| Task | Command |
|---|---|
| Release committed code | `bash deploy/release.sh` (builds on the PC, migrates, health-checks, rolls the code back if unhealthy) |
| Razorpay keys | `ssh -t tcvps /srv/toolyconvert-leads/bin/configure razorpay` |
| Super admin | Sign up on the site first, then `ssh -t tcvps /srv/toolyconvert-leads/bin/configure admin` |
| Check worker sandbox | `ssh tcvps /srv/toolyconvert-leads/bin/netcheck` |
| Logs | `ssh tcvps journalctl -u leads-api -u leads-web -u leads-worker -n 100` |
| Open to Google | delete the `X-Robots-Tag` line in `/etc/nginx/sites-available/leads.toolyconvert.com` (and in `deploy/server/nginx/leads.conf`), then `nginx -t && systemctl reload nginx` |

Razorpay webhook: `https://leads.toolyconvert.com/api/billing/webhook`, events `payment.captured`, `order.paid`, `payment.failed`.

`deploy/server/setup.sh` was run once (`base`, then `nginx`). Old releases are not deleted automatically.

## City search and Google Places (optional)

Suggestions come from `backend/geo/cities.tsv.gz` (GeoNames, CC BY 4.0). Rebuild it once or twice a year
with `python tools/build_cities.py <folder>`.

`GOOGLE_PLACES_API_KEY` adds small towns and neighbourhoods the list does not know. Rules we follow:

- Names for suggestions only. Google does not allow storing or exporting its business data, so leads never come from it.
- The key must be a server key: API restriction "Places API (New)", application restriction "IP addresses" with the
  server's address. A key restricted to websites does not work here.
- `GOOGLE_PLACES_DAILY_CAP` (300) stays under the 10,000 free requests a month. Set a quota in Google Cloud as well.
- Before turning it on, name Google Maps in the Privacy and Terms pages, with links to Google's terms and privacy policy.

## Public listings (Overture Maps)

Searches read two free sources: OpenStreetMap, and the monthly files of Overture Maps
(about 100 million places worldwide). Nothing is imported into MySQL. For each search
the worker downloads only the blocks that cover the area and keeps them for 30 days in
`/var/lib/leads-listings/listings.db`, at most 500 MB (`LISTINGS_MAX_MB`). The file can
be deleted at any time. Once a day the worker looks for a new release and, when there is
one, downloads its index (about 50 MB).

When a business asks to be removed, also add its phone, email or website as one line in
`/var/lib/leads-listings/removed.txt`. It then stays out of new searches from every source.

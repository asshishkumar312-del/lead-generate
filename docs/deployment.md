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

#!/bin/bash
# One-time server setup for Toolyconvert Leads. Safe to run again.
#   setup.sh base      user, folders, database, secrets, services (not started)
#   setup.sh nginx     certificate and site for leads.toolyconvert.com
set -euo pipefail
KIT=$(cd "$(dirname "$0")" && pwd)
ROOT=/srv/toolyconvert-leads
SOCK=/var/run/mysqld/mysqld.sock

base() {
  id leads >/dev/null 2>&1 || useradd --system --user-group --home-dir "$ROOT" --shell /usr/sbin/nologin leads
  install -d -o root -g leads -m 750 "$ROOT" "$ROOT"/{releases,venvs,shared,bin}
  install -d -o root -g root -m 700 "$ROOT/incoming"
  install -d -o leads -g leads -m 700 "$ROOT/backups"
  install -o root -g leads -m 750 "$KIT"/bin/* "$ROOT/bin/"
  chmod 700 "$ROOT/bin/configure" "$ROOT/bin/activate-release"

  if [[ -f "$ROOT/shared/.env" ]]; then
    echo "shared/.env exists: database and secrets left as they are"
  else
    local app mig bak
    app=$(openssl rand -hex 24); mig=$(openssl rand -hex 24); bak=$(openssl rand -hex 24)
    mysql --defaults-extra-file=/root/.studio-mysql-root.cnf <<SQL
CREATE DATABASE IF NOT EXISTS leadgen CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE USER IF NOT EXISTS 'leadgen_app'@'localhost' IDENTIFIED BY '$app';
CREATE USER IF NOT EXISTS 'leadgen_migrate'@'localhost' IDENTIFIED BY '$mig';
CREATE USER IF NOT EXISTS 'leadgen_backup'@'localhost' IDENTIFIED BY '$bak';
ALTER USER 'leadgen_app'@'localhost' IDENTIFIED BY '$app';
ALTER USER 'leadgen_migrate'@'localhost' IDENTIFIED BY '$mig';
ALTER USER 'leadgen_backup'@'localhost' IDENTIFIED BY '$bak';
GRANT SELECT, INSERT, UPDATE, DELETE ON leadgen.* TO 'leadgen_app'@'localhost';
GRANT ALL PRIVILEGES ON leadgen.* TO 'leadgen_migrate'@'localhost';
GRANT SELECT, SHOW VIEW, TRIGGER, EVENT ON leadgen.* TO 'leadgen_backup'@'localhost';
SQL
    umask 077
    printf 'MIGRATE_DATABASE_URL=mysql+pymysql://leadgen_migrate:%s@localhost/leadgen?unix_socket=%s&charset=utf8mb4\n' \
      "$mig" "$SOCK" >"$ROOT/shared/migrate.env"
    printf '[client]\nuser=leadgen_backup\npassword=%s\nsocket=%s\n' "$bak" "$SOCK" >"$ROOT/shared/backup.cnf"
    cat >"$ROOT/shared/.env.new" <<ENV
APP_ENV=production
DATABASE_URL=mysql+pymysql://leadgen_app:$app@localhost/leadgen?unix_socket=$SOCK&charset=utf8mb4
DB_POOL_SIZE=3
DB_POOL_OVERFLOW=3
AUTH_SECRET=$(openssl rand -hex 48)
IP_HASH_SECRET=$(openssl rand -hex 32)
ALLOWED_ORIGINS=https://leads.toolyconvert.com
TRUST_PROXY=1
RATE_LIMITS=1
BILLING_DEV_GRANTS=0
CRAWLER_DENY_IPS=200.97.166.50
WORKER_CONCURRENCY=2
MAIL_TRANSPORT=disabled
REQUIRE_EMAIL_VERIFICATION=0
ADMIN_EMAILS=
ENV
    chown root:leads "$ROOT/shared/.env.new" "$ROOT/shared/backup.cnf"
    chmod 640 "$ROOT/shared/.env.new" "$ROOT/shared/backup.cnf"
    mv "$ROOT/shared/.env.new" "$ROOT/shared/.env"
    umask 022
    echo "database, users and secrets created"
  fi
  install -o root -g root -m 644 "$KIT"/units/* /etc/systemd/system/
  systemctl daemon-reload
  systemctl enable --quiet leads-api leads-web leads-worker leads-backup.timer
  echo "base done"
}

disable_site() { unlink /etc/nginx/sites-enabled/leads.toolyconvert.com; echo "nginx refused the config; the Leads site was disabled, other sites untouched"; exit 1; }

nginx_site() {
  local site=/etc/nginx/sites-available/leads.toolyconvert.com
  local link=/etc/nginx/sites-enabled/leads.toolyconvert.com
  if [[ ! -d /etc/letsencrypt/live/leads.toolyconvert.com ]]; then
    install -m 644 "$KIT/nginx/leads-http.conf" "$site"; ln -sfn "$site" "$link"
    nginx -t || disable_site
    systemctl reload nginx
    certbot certonly --non-interactive --webroot -w /var/www/letsencrypt --cert-name leads.toolyconvert.com \
      -d leads.toolyconvert.com -d www.leads.toolyconvert.com --deploy-hook "systemctl reload nginx"
  fi
  install -m 644 "$KIT/nginx/leads.conf" "$site"; ln -sfn "$site" "$link"
  nginx -t || disable_site
  systemctl reload nginx
  echo "nginx done"
}

case "${1:-}" in base) base ;; nginx) nginx_site ;; *) sed -n '2,4p' "$0"; exit 1 ;; esac

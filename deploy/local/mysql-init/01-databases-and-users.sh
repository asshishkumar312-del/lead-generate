#!/bin/sh
# Creates the Leads databases and least-privilege users (same model as Studio).
# Runs automatically inside the local Docker container on first start.
# Production users are created by hand with 'localhost' hosts (see
# docs/deployment-plan.md). '%' is used here only because Docker publishes the
# port through NAT. Runs in a subshell so `set -eu` does not leak into the
# MySQL image's entrypoint, which sources this file.
(
set -eu
mysql --protocol=socket -uroot -p"$MYSQL_ROOT_PASSWORD" <<SQL
CREATE DATABASE IF NOT EXISTS leadgen      CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE DATABASE IF NOT EXISTS leadgen_test CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;

-- Runtime user: data only, no schema changes.
CREATE USER IF NOT EXISTS 'leadgen_app'@'%' IDENTIFIED BY '${LEADGEN_APP_PASSWORD}';
GRANT SELECT, INSERT, UPDATE, DELETE ON leadgen.*      TO 'leadgen_app'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON leadgen_test.* TO 'leadgen_app'@'%';

-- Migration user: schema changes on the Leads databases only.
CREATE USER IF NOT EXISTS 'leadgen_migrate'@'%' IDENTIFIED BY '${LEADGEN_MIGRATE_PASSWORD}';
GRANT ALL PRIVILEGES ON leadgen.*      TO 'leadgen_migrate'@'%';
GRANT ALL PRIVILEGES ON leadgen_test.* TO 'leadgen_migrate'@'%';

FLUSH PRIVILEGES;
SQL
)

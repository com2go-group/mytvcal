#!/usr/bin/env bash
# Nightly: pg_dump -> gzip -> Google Cloud Storage. Cron: 15 3 * * * /home/mytvcal/mytvcal/deploy/backup.sh
set -euo pipefail
cd /home/mytvcal/mytvcal
BUCKET="${BACKUP_BUCKET:?set BACKUP_BUCKET, e.g. gs://mytvcal-backups}"
ENGINE="$(command -v podman || command -v docker)"
F="/var/backups/mytvcal/mytvcal-$(date -u +%F).sql.gz"
mkdir -p "$(dirname "$F")"
$ENGINE exec mytvcal_db_1 pg_dump -U mytvcal mytvcal | gzip > "$F" 2>/dev/null || \
  $ENGINE exec mytvcal-db-1 pg_dump -U mytvcal mytvcal | gzip > "$F"
gcloud storage cp "$F" "$BUCKET/" --quiet
find /var/backups/mytvcal -name '*.sql.gz' -mtime +7 -delete

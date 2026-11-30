#!/usr/bin/env bash
# MongoDB zaxira nusxasi (mongodump, gzip arxiv). Har kuni cron'dan:
#
#   15 3 * * * /opt/crm/app/deploy/scripts/backup.sh >> /opt/crm/backups/backup.log 2>&1
#
# Ulanish manzili crm-backend/.env dan olinadi (MONGODB_URI, MONGODB_DB) va buyruq qatoriga
# chiqmaydi (`ps` da ko'rinmasin). Eski nusxalar CRM_BACKUP_KEEP_DAYS kundan keyin o'chiriladi.
#
# Sozlash (ixtiyoriy, muhit o'zgaruvchilari):
#   CRM_APP_DIR            — repo papkasi (standart: /opt/crm/app)
#   CRM_BACKUP_DIR         — nusxalar papkasi (standart: /opt/crm/backups)
#   CRM_BACKUP_KEEP_DAYS   — necha kun saqlanadi (standart: 14)
#   CRM_BACKUP_REMOTE      — rclone manzili (masalan, "s3:crm-zaxira/kunlik"): nusxa server
#                            tashqarisiga ham ko'chiriladi. VPS yo'qolsa, zaxira ham yo'qolmasin.
set -euo pipefail

APP_DIR="${CRM_APP_DIR:-/opt/crm/app}"
BACKUP_DIR="${CRM_BACKUP_DIR:-/opt/crm/backups}"
KEEP_DAYS="${CRM_BACKUP_KEEP_DAYS:-14}"
ENV_FILE="$APP_DIR/crm-backend/.env"
# shellcheck source=lib.sh
source "${BASH_SOURCE[0]%/*}/lib.sh"

if [[ ! -r "$ENV_FILE" ]]; then
  echo "$(date -Is) XATO: $ENV_FILE o'qib bo'lmadi" >&2
  exit 1
fi
URI="$(read_env "$ENV_FILE" MONGODB_URI)"
DB="$(read_env "$ENV_FILE" MONGODB_DB)"
DB="${DB:-crm}"
if [[ -z "$URI" ]]; then
  echo "$(date -Is) XATO: $ENV_FILE da MONGODB_URI yo'q" >&2
  exit 1
fi

umask 077
mkdir -p "$BACKUP_DIR"
STAMP="$(date -u +%Y%m%d-%H%M%S)"
FILE="$BACKUP_DIR/crm-$STAMP.archive.gz"
PARTIAL="$FILE.partial"
CONFIG="$(mktemp)"
trap 'rm -f "$CONFIG" "$PARTIAL"' EXIT

write_mongo_config "$CONFIG" "$(uri_without_db "$URI")"
mongodump --config="$CONFIG" --db="$DB" --gzip --archive="$PARTIAL" --quiet
# Yarim yozilgan fayl hech qachon "tayyor nusxa" bo'lib qolmasin.
mv "$PARTIAL" "$FILE"

if [[ -n "${CRM_BACKUP_REMOTE:-}" ]]; then
  rclone copy "$FILE" "$CRM_BACKUP_REMOTE"
fi

find "$BACKUP_DIR" -maxdepth 1 -type f -name 'crm-*.archive.gz' -mtime +"$KEEP_DAYS" -delete

echo "$(date -Is) zaxira tayyor: $FILE ($(du -h "$FILE" | cut -f1))"

#!/usr/bin/env bash
# Zaxira nusxasidan tiklash (mongorestore).
#
#   deploy/scripts/restore.sh <arxiv> --to-db crm_tekshiruv   # sinov: boshqa bazaga, ishlayotganiga tegmaydi
#   deploy/scripts/restore.sh <arxiv>                          # ishlayotgan bazani almashtirish
#
# Ishlayotgan bazaga tiklashdan oldin: `pm2 stop crm-backend` (yozuvlar aralashib ketmasin), keyin
# `pm2 start crm-backend`. Bazadagi kolleksiyalar arxivdagisi bilan to'liq almashtiriladi (--drop),
# shuning uchun baza nomini qo'lda yozib tasdiqlash so'raladi.
#
#   --from-db <nom>   arxivdagi baza nomi (standart: .env dagi MONGODB_DB)
#   --to-db <nom>     qaysi bazaga tiklanadi (standart: .env dagi MONGODB_DB)
set -euo pipefail

APP_DIR="${CRM_APP_DIR:-/opt/crm/app}"
ENV_FILE="$APP_DIR/crm-backend/.env"
# shellcheck source=lib.sh
source "${BASH_SOURCE[0]%/*}/lib.sh"

ARCHIVE=""
FROM_DB=""
TO_DB=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    --from-db) FROM_DB="${2:-}"; shift 2 ;;
    --to-db) TO_DB="${2:-}"; shift 2 ;;
    -*) echo "Noma'lum parametr: $1" >&2; exit 1 ;;
    *) ARCHIVE="$1"; shift ;;
  esac
done

if [[ -z "$ARCHIVE" || ! -r "$ARCHIVE" ]]; then
  echo "Foydalanish: $0 <arxiv.archive.gz> [--to-db <nom>] [--from-db <nom>]" >&2
  exit 1
fi
if [[ ! -r "$ENV_FILE" ]]; then
  echo "XATO: $ENV_FILE o'qib bo'lmadi" >&2
  exit 1
fi

URI="$(read_env "$ENV_FILE" MONGODB_URI)"
DEFAULT_DB="$(read_env "$ENV_FILE" MONGODB_DB)"
DEFAULT_DB="${DEFAULT_DB:-crm}"
FROM_DB="${FROM_DB:-$DEFAULT_DB}"
TO_DB="${TO_DB:-$DEFAULT_DB}"
if [[ ! "$FROM_DB" =~ ^[A-Za-z0-9_-]{1,63}$ || ! "$TO_DB" =~ ^[A-Za-z0-9_-]{1,63}$ ]]; then
  echo "XATO: baza nomi faqat harf, raqam, _ va - bo'lishi mumkin" >&2
  exit 1
fi

echo "Arxiv:  $ARCHIVE"
echo "Tiklanadi: $FROM_DB → $TO_DB (mavjud kolleksiyalar almashtiriladi)"
if [[ "$TO_DB" == "$DEFAULT_DB" ]]; then
  echo "DIQQAT: bu ishlayotgan baza. Backend to'xtatilganmi? (pm2 stop crm-backend)"
fi
read -r -p "Tasdiqlash uchun baza nomini yozing ($TO_DB): " CONFIRM
if [[ "$CONFIRM" != "$TO_DB" ]]; then
  echo "Bekor qilindi."
  exit 1
fi

umask 077
CONFIG="$(mktemp)"
trap 'rm -f "$CONFIG"' EXIT
write_mongo_config "$CONFIG" "$(uri_without_db "$URI")"

mongorestore --config="$CONFIG" --gzip --archive="$ARCHIVE" \
  --nsInclude="$FROM_DB.*" --nsFrom="$FROM_DB.*" --nsTo="$TO_DB.*" \
  --drop --quiet

echo "Tiklandi: $TO_DB"

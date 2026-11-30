#!/usr/bin/env bash
# Yangi versiyani o'rnatish (serverda, ilova foydalanuvchisi nomidan):
#
#   /opt/crm/app/deploy/scripts/update.sh
#
# Tartib: zaxira → git pull → backend paketlari va indekslar → panel build → pm2 reload → tekshiruv.
# Biror qadam xato bersa — skript to'xtaydi, ishlab turgan versiyaga tegilmagan bo'ladi
# (panel build'i muvaffaqiyatli tugagandan keyingina almashtiriladi).
set -euo pipefail

APP_DIR="${CRM_APP_DIR:-/opt/crm/app}"
SCRIPTS="$APP_DIR/deploy/scripts"
cd "$APP_DIR"

step() { printf '\n==> %s\n' "$1"; }

if [[ -n "$(git status --porcelain --untracked-files=no)" ]]; then
  echo "XATO: serverdagi kodda qo'lda o'zgartirilgan fayllar bor (git status). Avval ularni hal qiling." >&2
  exit 1
fi

step "Zaxira nusxa"
"$SCRIPTS/backup.sh"

step "Yangi kod"
BEFORE="$(git rev-parse --short HEAD)"
if git symbolic-ref -q HEAD >/dev/null; then
  git pull --ff-only
else
  # Orqaga qaytish: `git checkout <commit>` dan keyin — tanlangan commit o'rnatiladi, pull yo'q.
  echo "Aniq commit tanlangan (branch'da emas) — pull qilinmaydi."
fi
AFTER="$(git rev-parse --short HEAD)"
echo "$BEFORE → $AFTER"

step "Backend: paketlar va indekslar"
(cd crm-backend && npm ci --omit=dev --no-audit --no-fund && npm run db:indexes)

step "Panel: build (ishlab turgan panel hali o'zgarmaydi)"
(cd crm-sotuv-paneli && npm ci --no-audit --no-fund && NEXT_DIST_DIR=.next-new npm run build)

step "Almashtirish"
pm2 stop crm-panel >/dev/null
rm -rf crm-sotuv-paneli/.next-old
if [[ -d crm-sotuv-paneli/.next ]]; then mv crm-sotuv-paneli/.next crm-sotuv-paneli/.next-old; fi
mv crm-sotuv-paneli/.next-new crm-sotuv-paneli/.next
pm2 startOrReload deploy/ecosystem.config.cjs --update-env
pm2 save >/dev/null

step "Tekshiruv"
for _ in $(seq 1 30); do
  if curl -fsS http://127.0.0.1:4000/api/health >/dev/null 2>&1 && curl -fsS -o /dev/null http://127.0.0.1:3000/login 2>/dev/null; then
    echo "Tayyor: $AFTER ishlayapti."
    exit 0
  fi
  sleep 2
done
echo "XATO: 60 soniyada backend yoki panel javob bermadi. Loglar: pm2 logs --lines 100" >&2
echo "Orqaga qaytish: git checkout $BEFORE va shu skriptni qayta ishga tushiring (yoki deploy/README.md → Orqaga qaytish)." >&2
exit 1

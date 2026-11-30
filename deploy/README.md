# Serverga o'rnatish

Bitta VPS: nginx (HTTPS) → backend va panel (pm2) → MongoDB. Hammasi shu papkadagi fayllar bilan.

```
brauzer ──HTTPS──▶ nginx :443 ──┬── /api/*   ──▶ backend  127.0.0.1:4000   (pm2: crm-backend)
                                └── qolgani  ──▶ panel    127.0.0.1:3000   (pm2: crm-panel)
backend ──▶ MongoDB 127.0.0.1:27017 (replica set rs0)
cron 03:15 ──▶ scripts/backup.sh ──▶ /opt/crm/backups (+ ixtiyoriy rclone)
```

Backend va panel faqat `127.0.0.1` da tinglaydi — tashqaridan faqat 80/443 (nginx) va 22 (SSH) ochiq.

| Fayl | Nima |
|---|---|
| `ecosystem.config.cjs` | pm2: ikkala jarayon, xotira cheklovi, qayta ishga tushish |
| `env/backend.env.example` | → `crm-backend/.env` |
| `env/panel.env.example` | → `crm-sotuv-paneli/.env.production.local` (build'dan oldin) |
| `nginx/crm-acme.conf` | Birinchi sertifikat olish uchun vaqtinchalik (faqat 80-port) |
| `nginx/crm-panel.conf` | Asosiy: HTTPS, /api → backend, so'rovlar cheklovi, sarlavhalar |
| `scripts/backup.sh` | `mongodump` → `/opt/crm/backups`, eskilarini o'chirish, rclone |
| `scripts/restore.sh` | Zaxiradan tiklash (sinov bazasiga yoki ishlayotganiga) |
| `scripts/update.sh` | Yangi versiya: zaxira → pull → build → almashtirish → tekshiruv |

Pastdagi misollarda domen `panel.markaz.uz`, foydalanuvchi `crm`, papka `/opt/crm` — o'zingiznikiga almashtiring.

## 1. Server

Ubuntu 24.04, kamida 2 GB RAM (panel build'i uchun; 1 GB bo'lsa swap qo'shing).

```bash
sudo apt update && sudo apt install -y git curl nginx certbot ufw
curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash - && sudo apt install -y nodejs
sudo npm install -g pm2

sudo ufw allow OpenSSH && sudo ufw allow 'Nginx Full' && sudo ufw enable

sudo adduser --disabled-password --gecos "" crm
sudo mkdir -p /opt/crm/backups && sudo chown -R crm:crm /opt/crm
sudo timedatectl set-timezone Asia/Tashkent   # cron vaqtlari shu bo'yicha (ilova o'zi Toshkent vaqtida hisoblaydi)
```

Node.js versiyasi: `node -v` → `v24.x` (TypeScript build'siz, to'g'ridan-to'g'ri ishlaydi).

## 2. MongoDB

Tranzaksiyalar ishlatiladi — baza **replica set** bo'lishi shart (bitta server bo'lsa ham).

### A) Shu VPS'da (MongoDB 8.0 Community)

O'rnatish — rasmiy qo'llanma bo'yicha (`mongodb-org` paketi; `mongosh` va `mongodump`/`mongorestore` shu bilan keladi).
Keyin kalit fayl va sozlama:

```bash
sudo mkdir -p /etc/mongodb
openssl rand -base64 756 | sudo tee /etc/mongodb/keyfile >/dev/null
sudo chown mongodb:mongodb /etc/mongodb/keyfile && sudo chmod 400 /etc/mongodb/keyfile
```

`/etc/mongod.conf` ga (mavjud `net` bo'limini almashtiring):

```yaml
net:
  port: 27017
  bindIp: 127.0.0.1
security:
  authorization: enabled
  keyFile: /etc/mongodb/keyfile
replication:
  replSetName: rs0
```

```bash
sudo systemctl enable --now mongod && sudo systemctl restart mongod
mongosh --eval 'rs.initiate({ _id: "rs0", members: [{ _id: 0, host: "127.0.0.1:27017" }] })'
mongosh --quiet --eval 'db.hello().isWritablePrimary'    # `true` bo'lguncha bir necha soniya kuting
```

Foydalanuvchilar (birinchisi — hali hech kim yo'qligida, localhost orqali yaratiladi):

```bash
mongosh admin --eval 'db.createUser({ user: "admin", pwd: passwordPrompt(), roles: ["root"] })'
mongosh -u admin --authenticationDatabase admin --eval '
  db.getSiblingDB("crm").createUser({ user: "crm", pwd: passwordPrompt(), roles: [
    { role: "readWrite", db: "crm" },
    { role: "readWrite", db: "crm_tekshiruv" }   // zaxirani sinab tiklash uchun
  ] })'
```

Parollarni `openssl rand -hex 24` bilan yarating — faqat harf va raqam, manzilga qo'yganda kodlash shart emas.
`admin` paroli faqat sizda qoladi, ilova `crm` foydalanuvchisi bilan ishlaydi:

```
MONGODB_URI=mongodb://crm:<parol>@127.0.0.1:27017/crm?replicaSet=rs0&authSource=crm
```

### B) MongoDB Atlas

Atlas klaster allaqachon replica set. Network Access'ga VPS IP'sini qo'shing, `MONGODB_URI` ga
`mongodb+srv://...` manzilini yozing (DNS muammosi bo'lsa — `DNS_SERVERS=1.1.1.1,8.8.8.8`).
Zaxira uchun VPS'ga faqat `mongodb-database-tools` paketini o'rnatish kifoya.

## 3. Kod va sozlamalar

```bash
sudo -iu crm
git clone git@github.com:najmiddin3003/crm.git /opt/crm/app   # yopiq repo — faqat o'qish huquqli deploy key bilan
cd /opt/crm/app

cp deploy/env/backend.env.example crm-backend/.env && chmod 600 crm-backend/.env
cp deploy/env/panel.env.example crm-sotuv-paneli/.env.production.local
```

`crm-backend/.env` da to'ldiriladi:

| O'zgaruvchi | Qiymat |
|---|---|
| `MONGODB_URI` | 2-bo'limdagi manzil |
| `PANEL_URL` | `https://panel.markaz.uz` — CSRF tekshiruvi va Telegram havolalari uchun, **shart** |
| `SETTINGS_ENCRYPTION_KEY` | `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"` — Telegram tokeni shu bilan shifrlanadi. **Zaxira qilib qo'ying**: yo'qolsa botni qayta ulash kerak |
| `JOBS_ENABLED` | `true` — CRM/DNS/SSL tekshiruvlari, Telegram xabarlari |
| `TRUST_PROXY` | `1` o'zgarmaydi: oldida faqat nginx turibdi |

`COOKIE_SECURE` bo'sh qoladi (production'da o'zi `true`). Panel faylida o'zgartiradigan narsa yo'q.

## 4. Birinchi ishga tushirish

```bash
cd /opt/crm/app/crm-backend
npm ci --omit=dev
npm run db:indexes
npm run user -- create-director --email boss@markaz.uz --name "Ism Familiya" --phone "+998 90 123 45 67"
#   parol ikki marta so'raladi (kamida 10 belgi, ekranda ko'rinmaydi)

cd ../crm-sotuv-paneli
npm ci
npm run build

cd ..
pm2 start deploy/ecosystem.config.cjs
pm2 save
pm2 startup        # chiqqan `sudo env PATH=... pm2 startup ...` qatorini nusxalab bajaring
pm2 install pm2-logrotate

curl -fsS http://127.0.0.1:4000/api/health
```

- Production'da `npm run db:seed` ishlamaydi (demo ma'lumot haqiqiy bazaga tushmasin).
- Qolgan xodimlarni direktor paneldan qo'shadi. Panelda parol yo'q — xodim qo'shilgach, serverda:
  `npm run user -- set-password xodim@markaz.uz` (shu buyruq parolni unutganda ham ishlatiladi;
  xodimning ochiq sessiyalari yopiladi).
- Ishga tushishda backend logida ogohlantirishlar bo'lsa (`pm2 logs crm-backend --lines 50`) —
  ular `.env` dagi nimani to'g'rilash kerakligini aytadi (masalan, `PANEL_URL` yo'q).

## 5. nginx va HTTPS

Domen DNS'da (A yozuv) VPS IP'siga qaragan bo'lishi kerak. Avval sertifikat olish uchun vaqtinchalik sozlama:

```bash
cd /opt/crm/app
sudo mkdir -p /var/www/certbot
sudo rm -f /etc/nginx/sites-enabled/default
sed "s/PANEL_DOMAIN/panel.markaz.uz/g" deploy/nginx/crm-acme.conf | sudo tee /etc/nginx/sites-available/crm-panel >/dev/null
sudo ln -sf /etc/nginx/sites-available/crm-panel /etc/nginx/sites-enabled/crm-panel
sudo nginx -t && sudo systemctl reload nginx

sudo certbot certonly --webroot -w /var/www/certbot -d panel.markaz.uz \
  --email admin@markaz.uz --agree-tos --no-eff-email \
  --deploy-hook "systemctl reload nginx"
```

Sertifikat olingach — asosiy sozlama:

```bash
sed "s/PANEL_DOMAIN/panel.markaz.uz/g" deploy/nginx/crm-panel.conf | sudo tee /etc/nginx/sites-available/crm-panel >/dev/null
sudo nginx -t && sudo systemctl reload nginx
sudo certbot renew --dry-run      # avtomatik yangilanish ishlashini tekshirish
```

Sertifikat 60–90 kunda o'zi yangilanadi (certbot timer), yangilangach nginx qayta yuklanadi.
`crm-panel.conf` da: HTTP → HTTPS, HSTS, login'ga daqiqada 10 ta so'rov (IP bo'yicha), API'ga 20/s.

## 6. Zaxira nusxa

```bash
crontab -e      # crm foydalanuvchisi nomidan
```

```
15 3 * * * /opt/crm/app/deploy/scripts/backup.sh >> /opt/crm/backups/backup.log 2>&1
```

- Har kuni `crm-YYYYMMDD-HHMMSS.archive.gz` (UTC vaqtida), 14 kundan eskilari o'chiriladi
  (`CRM_BACKUP_KEEP_DAYS`). Yarim yozilgan fayl tayyor nusxa bo'lib qolmaydi.
- **Server tashqarisiga nusxa**: VPS yo'qolsa zaxira ham yo'qolmasin. `rclone config` bilan masofaviy
  joy sozlang va cron qatoriga qo'shing: `CRM_BACKUP_REMOTE=s3:crm-zaxira/kunlik /opt/crm/app/deploy/...`.
- `SETTINGS_ENCRYPTION_KEY` va `.env` alohida, xavfsiz joyda saqlansin — baza zaxirasida ular yo'q.

**Tiklashni sinab ko'ring** (oyiga bir marta yaxshi odat) — ishlayotgan bazaga tegmaydi:

```bash
deploy/scripts/restore.sh /opt/crm/backups/crm-20260101-221500.archive.gz --to-db crm_tekshiruv
mongosh -u admin --authenticationDatabase admin --eval 'db.getSiblingDB("crm_tekshiruv").users.countDocuments()'
```

Haqiqiy tiklash (ma'lumot buzilgan yoki o'chib ketgan bo'lsa):

```bash
pm2 stop crm-backend
deploy/scripts/restore.sh /opt/crm/backups/<fayl>.archive.gz     # baza nomini yozib tasdiqlaysiz
pm2 start crm-backend
```

## 7. Yangilash

```bash
sudo -iu crm
/opt/crm/app/deploy/scripts/update.sh
```

Tartib: zaxira → `git pull --ff-only` → backend paketlari va indekslar → panel yangi papkaga build qilinadi
(ishlab turgan panel shu payt o'zgarmaydi) → almashtirish va `pm2 reload` → health tekshiruvi.
Biror qadam xato bersa skript to'xtaydi; build xato bersa ishlayotgan versiya joyida qoladi.

Serverda fayl qo'lda o'zgartirilgan bo'lsa skript ishlamaydi — o'zgarishni repo orqali kiriting.

### Orqaga qaytish

```bash
cd /opt/crm/app
git log --oneline -5                       # qaysi versiyaga qaytish
git checkout <oldingi-commit>
deploy/scripts/update.sh                   # branch'da emas — pull qilmaydi, qolgan qadamlar bir xil
```

Tezkor variant (faqat panel, build'siz): avvalgi build `crm-sotuv-paneli/.next-old` da saqlanadi —
`pm2 stop crm-panel`, `.next` ↔ `.next-old` nomlarini almashtiring, `pm2 start crm-panel`.

Tuzatish tayyor bo'lgach asosiy branch'ga qaytish: `git checkout <branch>` va yana `update.sh`.

Indekslar faqat qo'shiladi (`db:indexes` eski indeksni o'chirmaydi), shuning uchun eski versiya yangi
bazada ishlayveradi. Agar yangi versiya ma'lumot tuzilmasini o'zgartirgan bo'lsa — yangilashdan oldingi
zaxiradan tiklang (6-bo'lim).

## 8. Monitoring agenti va Telegram

- Markazlar VPS'laridan CPU/RAM/disk: [crm-backend README → Monitoring agenti](../crm-backend/README.md#monitoring-agenti-postapiagentmetrics).
  Kalit shu serverda: `cd /opt/crm/app/crm-backend && npm run agent:key -- <server nomi>`;
  agent manzili `CRM_API_URL=https://panel.markaz.uz/api`.
- Telegram bot: IT xodimi paneldagi Sozlamalar → Telegram'da tokenni kiritadi
  (`SETTINGS_ENCRYPTION_KEY` bo'lishi shart), chatlar va bildirishnoma turlarini tanlaydi.
  Xabarlar `JOBS_ENABLED=true` bo'lsa yuboriladi.

## 9. Tekshiruv ro'yxati

- [ ] `curl -fsS https://panel.markaz.uz/api/health` → `{"status":"ok",...}`
- [ ] `http://panel.markaz.uz` → `https://` ga o'tadi; brauzerda qulf belgisi
- [ ] `pm2 status` — ikkalasi `online`; `pm2 logs crm-backend --lines 50` da ogohlantirish yo'q
- [ ] Direktor bilan kirish, chiqish; 5 marta noto'g'ri parol → shu hisobga 15 daqiqa kirib bo'lmaydi
- [ ] `curl -I http://<VPS IP>:4000` va `:3000` tashqaridan **ochilmaydi**
- [ ] `sudo reboot` dan keyin hammasi o'zi ko'tariladi (`pm2 startup`, `mongod`, `nginx`)
- [ ] Ertasi kuni `/opt/crm/backups` da nusxa bor, `backup.log` da xato yo'q
- [ ] Tiklash sinovi (`--to-db crm_tekshiruv`) o'tdi

## Foydali buyruqlar

| Buyruq | Nima |
|---|---|
| `pm2 status` / `pm2 logs` / `pm2 monit` | Holat, loglar, jonli yuklama |
| `pm2 reload crm-backend` | `.env` o'zgargandan keyin (yoki `pm2 reload deploy/ecosystem.config.cjs --update-env`) |
| `sudo nginx -t && sudo systemctl reload nginx` | nginx sozlamasidan keyin |
| `sudo tail -f /var/log/nginx/error.log` | nginx xatolari |
| `npm run user -- set-password <email>` | Xodim parolini berish/almashtirish (`crm-backend` papkasida) |

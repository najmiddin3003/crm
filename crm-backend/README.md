# CRM backend

[CRM Sotuv paneli](../crm-sotuv-paneli) uchun backend. Panel bilan shartnoma —
[crm-sotuv-paneli/docs/API.md](../crm-sotuv-paneli/docs/API.md): endpoint'lar, ruxsatlar, xato formati.

## Texnologiyalar

- Node.js 24 — TypeScript **to'g'ridan-to'g'ri** ishga tushadi (type stripping), build bosqichi yo'q
- Express 5, MongoDB (Mongoose 9), Zod 4 (so'rovlarni tekshirish)
- pino (log), helmet (xavfsizlik sarlavhalari)
- Testlar: `node:test` + haqiqiy MongoDB (vaqtinchalik replica set, `mongodb-memory-server-core`)

## Ishga tushirish (lokal)

```bash
npm install
cp .env.example .env
npm run db:local     # 1-terminal: lokal MongoDB (127.0.0.1:27027, replica set rs0)
npm run db:seed      # demo ma'lumotlar (bir marta)
npm run dev          # 2-terminal: http://127.0.0.1:4000/api/health
```

Panelni shu backend bilan ochish — `crm-sotuv-paneli/.env.local`:

```bash
NEXT_PUBLIC_DATA_SOURCE=api
NEXT_PUBLIC_API_URL=/api
API_PROXY_TARGET=http://127.0.0.1:4000   # panel /api/* ni backendga uzatadi
```

Demo hisoblar (`npm run db:seed` dan keyin, parol `demo1234`): `direktor@demo.test`, `it@demo.test`,
`sotuv1..3@demo.test`; `it2@demo.test` — bloklangan. Hali yozilmagan modullar sahifada xato ko'rsatadi.

Lokal baza `~/.cache/mongodb-binaries/mongod-x64-win32-6.0.19.exe` binaridan foydalanadi
(boshqa joyda bo'lsa — `MONGOD_BINARY` env). Ma'lumotlar `.mongo-data/` da saqlanadi.
Atlas yoki VPS bazasi: `.env` dagi `MONGODB_URI` ni almashtirish kifoya (manzil faqat `.env` da).

| Buyruq | Nima qiladi |
|---|---|
| `npm run dev` | Server, fayl o'zgarsa o'zi qayta ishga tushadi |
| `npm start` | Server (production) |
| `npm run db:local` | Lokal MongoDB (faqat development) |
| `npm run db:seed` | Demo ma'lumotlarni bo'sh bazaga yuklash (`-- --reset` — qaytadan, `-- --keep-dates` — sanalarni surmasdan) |
| `npm run db:indexes` | Sxemalardagi indekslarni yaratish (production'da har deploydan keyin) |
| `npm run agent:key -- <server nomi>` | Server metrika agenti uchun kalit (bir marta ko'rsatiladi; `--revoke` — bekor qilish) |
| `npm run user -- create-director --email … --name "…" --phone "…"` | Birinchi direktor (yangi bazada) |
| `npm run user -- set-password <email>` | Xodimga parol berish yoki almashtirish (sessiyalari yopiladi) |
| `npm test` | Barcha testlar (vaqtinchalik baza o'zi ko'tariladi va o'chiriladi) |
| `npm run typecheck` | TypeScript tiplarini tekshirish |

Parol faqat shu buyruq orqali beriladi (panelda parol yo'q): klaviaturadan ikki marta so'raladi va
ekranda ko'rinmaydi; kamida 10 belgi. Panelda qo'shilgan xodim parol berilmaguncha kira olmaydi.

## Serverga o'rnatish

VPS, pm2, nginx + HTTPS, zaxira va yangilash — [deploy/README.md](../deploy/README.md).

## Muhit o'zgaruvchilari

`.env.example` ga qarang. Ishga tushishda tekshiriladi (`src/config/env.ts`) — xato bo'lsa server
qaysi o'zgaruvchi noto'g'riligini aytib to'xtaydi. `MONGODB_URI` qiymati logga va xato xabariga
hech qachon yozilmaydi.

`JOBS_ENABLED=true` — fon ishlarini yoqadi (pastda "Fon ishlari"). Standart — o'chiq: lokal demo bazada
`.test` domenlar tekshirilsa, hammasi "ishlamayapti" bo'lib qoladi. `PANEL_URL` — Telegram xabarlarida
hodisaga havola uchun panel manzili.

`SETTINGS_ENCRYPTION_KEY` — Telegram bot tokenini bazada shifrlash kaliti (32 bayt, base64). Berilmasa
qolgan hammasi ishlaydi, faqat botni ulab bo'lmaydi. Kalit almashsa yoki yo'qolsa saqlangan token
ochilmaydi — botni qayta ulash kerak. Yaratish:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

## Papka tuzilmasi

```
src/
├── server.ts        # Kirish nuqtasi: env → logger → MongoDB → HTTP, to'g'ri to'xtatish
├── app.ts           # Express ilovasi: log, helmet, JSON, /api yo'llari, xatolar
├── config/env.ts    # Muhit o'zgaruvchilari (Zod)
├── config/rbac.ts   # Rollar va ruxsatlar — paneldagi bilan AYNAN bir xil nusxa (test tekshiradi)
├── db/
│   ├── mongo.ts     # MongoDB ulanishi, ping, mongodb+srv uchun DNS
│   ├── models.ts    # Barcha modellar ro'yxati, indekslarni yaratish
│   ├── seed.ts      # Demo ma'lumotlarni yuklash (tekshiruv + bitta tranzaksiya)
│   ├── transaction.ts # withTransaction — yozuvlar birga yoziladi yoki hech biri
│   └── schema-helpers.ts
├── http/            # errors.ts (AppError), error-handler.ts, validate.ts (Zod → fieldErrors), cookies.ts,
│                    # list-query.ts (sahifalash, saralash), ids.ts (ObjectId parametrlar)
├── lib/             # logger.ts (pino, maxfiy maydonlar yashiriladi), text.ts (qidiruv, telefon, o'zbek alifbosi),
│                    # datetime.ts (Toshkent kuni va oyi chegaralari), secret-box.ts (AES-256-GCM shifrlash),
│                    # concurrency.ts (bir vaqtda N ta)
├── jobs/            # scheduler.ts (qulf MongoDB'da), index.ts (fon ishlari ro'yxati)
├── routes/health.ts # GET /api/health
└── modules/         # Har modulda: constants.ts (enum'lar) + *.model.ts (Mongoose)
    ├── auth/            # login/logout/me, sessiya, parol, ruxsat middleware, urinishlar cheklovi
    ├── users/           # user, staff-activity, staff-access + API (xodimlar, bloklash, huquq topshirish)
    ├── centers/         # center, center-activity + API: routes → schemas → service → view
    ├── infrastructure/  # server, domain, it-task, server-metric + API (serverlar, domenlar, vazifalar, metrikalar)
    ├── monitoring/      # probes.ts (HTTP/TLS/DNS), crm-check, domain-check, agent (metrikalar qabul qilish)
    ├── sales/           # lead, lead-activity + API (lidlar, bosqichlar, statistika, sotildi → markaz)
    ├── finance/         # transaction + API (kirim-chiqim, bekor qilish, ko'rsatkichlar, hisobotlar)
    ├── settings/        # telegram-settings + API (bot ulash, chatlar, sinov xabari), telegram-client.ts,
    │                    # telegram-notify.ts (hodisalarni chatlarga yuborish), telegram-delivery
    └── notifications/   # bildirishnoma turlari + API (hisoblash, o'qilgan holati), texts.ts (Telegram matni)
scripts/             # local-db.ts, seed.ts, indexes.ts, mongod-binary.ts, agent-key.ts
agent/               # metrics-agent.sh — VPS'da cron bilan ishlaydigan metrika agenti
test/                # *.test.ts + helpers/ (vaqtinchalik MongoDB, test server)
```

## Ma'lumotlar bazasi

Kolleksiyalar panelning demo bazasi bilan bir xil ([demo-data](../crm-sotuv-paneli/demo-data)):
`users`, `servers`, `centers`, `center_activities`, `domains`, `it_tasks`, `leads`, `lead_activities`,
`transactions`, `staff_activities`, `settings` (`staff_access` va `telegram` hujjatlari).
Ish jarayonida yaratiladiganlari: `sessions`, `login_attempts` (ikkalasi ham TTL bilan o'zi tozalanadi),
`notification_reads` (xodimning o'qigan bildirishnomalari), `server_metrics` (agent metrikalari, 8 kun),
`telegram_deliveries` (Telegram'ga yuborilganlar, 30 kun), `job_locks` (fon ishlari holati).

- `_id` — ObjectId, sanalar — Date, `__v` yo'q. API javobida ular avtomatik ravishda 24 belgili
  hex satr va ISO sanaga aylanadi — panel kutgan ko'rinish.
- Bog'lanishlar faqat ID orqali (`managerId`, `centerId`, `serverId`...), nomlar saqlanmaydi —
  javobda "populate" qilinadi. Hisoblanadigan qiymatlar (SSL holati, markazlar soni) saqlanmaydi.
- Hech narsa o'chirilmaydi: markaz — noaktiv, kirim/chiqim — bekor qilinadi, xodim — bloklanadi.
- Indekslar sxemada (`*.model.ts`). Development'da ulanishda avtomatik yaratiladi, production'da —
  `npm run db:indexes` bilan.

**Seed** (`npm run db:seed`) `crm-sotuv-paneli/demo-data/*.json` ni yuklaydi:
1. `_id` takrori va bog'lanishlar tekshiriladi (masalan, markazning menejeri `users` da bormi);
2. sanalar bugungi kunga suriladi — "muddati tugayapti" kabi holatlar paneldagi demo bilan bir xil chiqadi;
3. har bir yozuv sxema bo'yicha tekshiriladi, sxemada yo'q maydon bo'lsa — rad etiladi;
4. hammasi **bitta tranzaksiyada** yoziladi: xato bo'lsa baza avvalgi holicha qoladi.

Baza bo'sh bo'lmasa seed rad etadi (`-- --reset` bilan qaytadan yuklanadi, sessiyalar ham o'chadi).
`NODE_ENV=production` da umuman ishlamaydi. Barcha demo hisoblar paroli — `demo1234`.

## Kirish va ruxsatlar

- **Sessiya** — httpOnly cookie `crm_session` (`SameSite=Lax`, production'da `Secure`). Cookie'da
  tasodifiy token, bazada — uning SHA-256 xeshi. Faol bo'lmasa 7 kunda, har holda 30 kunda tugaydi.
  JWT emas: xodim bloklansa yoki chiqsa, sessiya darhol yaroqsiz.
- **Parol** — `node:crypto` scrypt (N=2^15, r=8, p=3), parametrlar xesh ichida. `passwordHash`
  javobga hech qachon chiqmaydi (`select: false` + `toJSON`). Email yo'q bo'lsa ham javob vaqti bir xil.
- **Urinishlar cheklovi** — 15 daqiqada: bitta email'ga bitta IP'dan 5 ta, bitta IP'dan 20 ta, bitta
  email'ga barcha IP'lardan 50 ta → `429` + `Retry-After`. Begona odam xato parol bilan direktorni
  bloklay olmaydi — faqat o'z IP'sini. Urinish parol tekshirilishidan oldin atomik band qilinadi
  (parallel so'rovlar ham chegaradan o'tmaydi), muvaffaqiyatli kirish hisobdan chiqariladi.
  Hisoblagich bazada, server qayta ishga tushsa ham saqlanadi. Parol xeshi bir vaqtda ko'pi bilan 2 ta
  hisoblanadi — hujum paytida ham server boshqa so'rovlarga javob beradi.
- **Ruxsat** — har so'rovda `req.auth` (xodim + samarali ruxsatlar: rol + topshirilgan huquq).
  Yo'llarda: `requireAuth` yoki `requirePermission("finance:view", ...)` — kirmagan 401, ruxsatsiz 403.
  Rol nomi bo'yicha tekshirilmaydi, faqat ruxsat bo'yicha (`src/config/rbac.ts`).
  Boshqa menejerning yozuvi — `404` (borligi ham bilinmaydi). Barcha yo'llar × rollar
  `test/access-matrix.test.ts` da tekshiriladi; yangi yo'l matritsaga qo'shilmasa test yiqiladi.

## Xavfsizlik

- **CSRF** — asosiy himoya `SameSite=Lax` cookie. Qo'shimcha: o'zgartiruvchi so'rov (POST/PUT/PATCH/
  DELETE) `Sec-Fetch-Site: cross-site` yoki `same-site` bo'lsa — `403` (qo'shni subdomen ham panel
  nomidan so'rov yubora olmaydi). Sarlavha yo'q eski brauzerda `Origin` — `PANEL_URL` bilan
  solishtiriladi. curl va monitoring agenti bu sarlavhalarni yubormaydi — ular o'tadi.
- **Kiritilgan ma'lumot** — barcha tana va query Zod orqali (ortiqcha maydonlar tashlanadi), query
  faqat oddiy satrlar (`?a[$gt]=` bazaga yetmaydi), qidiruv regex'i ekranlanadi va 100 belgi bilan cheklangan.
- **Monitoring (SSRF)** — CRM va SSL tekshiruvi ichki tarmoqqa ulanmaydi: domen 127.0.0.1, 10.x,
  172.16–31.x, 192.168.x, 169.254.x (bulut metadata), 100.64.x yoki IPv6 ichki manzilga ko'rsatsa —
  "javob yo'q". Manzil ulanish paytida tekshiriladi, DNS javobini almashtirib aylanib o'tib bo'lmaydi.
- **Loglar** — faqat metod, yo'l (query'siz: qidiruvda telefon, ism bo'lishi mumkin), holat va IP.
  Cookie, `Authorization`, parol va token maydonlari yozilmaydi.
- **Ishga tushishda ogohlantirish** (`src/config/env.ts` → `deploymentWarnings`): production'da
  `TRUST_PROXY=0` (nginx orqasida hamma bitta IP bo'lib ko'rinadi), Secure bo'lmagan cookie, tashqariga
  ochiq development rejimi, `PANEL_URL` yo'qligi.
- **Umumiy so'rovlar cheklovi** (har bir IP'ga) — nginx'da (`limit_req`), deploy bosqichida.
- **Qabul qilingan cheklovlar**: oyna qat'iy 15 daqiqalik (chegarada ikki baravar urinish mumkin);
  panel domeni ostida begona subdomen bo'lmasligi kerak (u `crm_session` nomli cookie o'rnatib qo'yishi
  mumkin) — kelajakda `__Host-` prefiksi.

## Markazlar (`/api/centers`)

| So'rov | Ruxsat |
|---|---|
| `GET /`, `/stats`, `/filter-options`, `/:id`, `/:id/activity` | `centers:view:all` yoki `centers:view:own` |
| `POST /` | `centers:create` (sotuv) |
| `PATCH /:id` | `centers:edit:own` — faqat o'z markazi |
| `PUT /:id/service` | `centers:service:manage` (istalgan) yoki `centers:edit:own` (o'ziniki) |
| `PATCH /:id/technical` | `centers:technical:manage` (IT) |
| `POST /:id/status` | `centers:toggle-status` (direktor), noaktiv qilishda sabab majburiy |

- **Ko'rinish doirasi** — `view:own` bo'lsa faqat `managerId` o'zi bo'lgan markazlar; boshqa markaz → `404`.
- **Javob qismlari ruxsatga bog'liq**: `contact`, `business` (menejer, izoh), `technical` (server, domen,
  SSL) — ruxsat bo'lmasa javobda umuman yo'q. Qidiruv maydonlari ham shunga qarab (domen bo'yicha
  qidiruv faqat texnik ruxsat bilan); texnik filtr (`crmStatus`, `serverId`) ruxsatsiz → `403`.
- **Ro'yxat**: `page`, `pageSize` (≤100), `search`, `sortBy` (`name`, `city`, `connectedAt`, `serviceEndDate`),
  `sortOrder`, filtrlar. Nom va shahar o'zbek alifbosi bo'yicha saralanadi (O‘, G‘, Sh, Ch — Z dan keyin):
  MongoDB'da "uz" saralash yo'qligi uchun bu ilovada qilinadi. Sahifa oshib ketsa — oxirgi sahifa.
- **Hisoblanadigan holatlar** saqlanmaydi: xizmat muddati (30 kun qolsa — "tugayapti"), domen (30 kun),
  SSL (14 kun).
- **Yozuvlar tranzaksiyada**: yangi markaz + tarix + IT'ga sozlash vazifasi (3 kun muddat) birga yoziladi.
  Tarixga faqat haqiqiy o'zgarish yoziladi (muddat uzaytirildi, server almashdi, versiya, holat).
- Server biriktirilganda CRM holati `pending` bo'lsa, server holatidan olinadi (`warning` → `degraded`);
  keyin haqiqiy holatni fon ishi yozadi (pastda "Fon ishlari").
- `managerId`, `status` kabi maydonlarni tana orqali o'zgartirib bo'lmaydi (sxemada yo'q — tashlanadi).

## IT moduli (`/infrastructure/overview`, `/servers`, `/domains`, `/it-tasks`)

Faqat IT xodimi: o'qish — `infrastructure:view`, o'zgartirish — `infrastructure:manage`
(direktor va sotuv menejeri → `403`).

| So'rov | Izoh |
|---|---|
| `GET /infrastructure/overview` | Serverlar holati, o'rtacha yuklama (ishlamayotganisiz), domen/SSL/DNS, ochiq vazifalar |
| `GET /servers`, `GET /servers/:id` | Markazlar soni (`centerCount`) hisoblanadi; saralash: `name`, `status`, `cpu`, `ram`, `centerCount` |
| `POST /servers`, `PATCH /servers/:id` | Nom kichik harfga o'giriladi, band nom → `409 { name: "duplicate" }`; resurs xatosi — `specs` |
| `GET /servers/:id/metrics?range=1h\|24h\|7d` | CPU/RAM/Disk nuqtalari (60 / 96 / 168 ta) |
| `GET /domains`, `PATCH /domains/:id` | Markaz nomi va SSL holati bilan; filtr: `dnsStatus`, `sslStatus`, `expiringWithinDays` |
| `GET /it-tasks`, `POST /it-tasks/:id/status` | Standart tartib: jarayonda → bajarilishi kerak → bajarilgan, ichida muddat bo'yicha |

- Serverning `status`, `usage`, `uptimeSeconds` formadan o'zgartirilmaydi — ularni metrika agenti yozadi.
  Yangi server `online`, yuklama 0 — agent ulanguncha.
- **Metrikalar**: agent ulangan serverda — haqiqiy (`server_metrics`, oraliq bo'laklari bo'yicha o'rtacha,
  agent jim bo'lgan bo'laklar bo'sh); agentsiz serverda — panel bilan bir xil demo qiymatlar.
- Serverlar soni kichik — markazlar soni va saralash ilovada; domen va vazifalar — bazada (sahifalab).

## Sotuv (`/api/leads`)

| So'rov | Ruxsat |
|---|---|
| `GET /`, `/stats`, `/:id`, `/:id/activities` | `leads:view:all` (direktor) yoki `leads:view:own` (sotuv) |
| `GET /manager-stats` | `leads:view:all` |
| `POST /`, `PATCH /:id`, `POST /:id/stage`, `POST /:id/activities` | `leads:manage:own` — faqat o'z lidi |
| `POST /:id/convert` | `leads:manage:own` + `centers:create` |

- **Ko'rinish doirasi** — menejer faqat o'z lidlarini ko'radi, boshqasi → `404`; direktor hammasini
  faqat ko'radi (o'zgartirishga `403`). `managerId` filtri doirani kengaytirmaydi.
- **Ro'yxat**: `search` (markaz, mas'ul shaxs, telefon, shahar), `stage`, `source`, `managerId`,
  `nextActionBefore`; `sortBy`: `stageChangedAt` (standart), `createdAt`, `centerName`, `dealAmount`,
  `nextActionDueAt`. Bo'sh qiymatlar (summa, keyingi qadam) har doim oxirida.
- **Bosqichlar**: `POST /:id/stage { stage, lostReason }` — "Rad etildi" uchun sabab majburiy,
  keyingi qadam tozalanadi. "Sotildi" bu yo'l bilan emas, faqat `convert` orqali. Har o'zgarish
  tarixga yoziladi.
- **Sotildi → markaz** (`POST /:id/convert { service, website, dealAmount }`) — bitta tranzaksiyada:
  markaz (lid ma'lumotlaridan) + markaz tarixi + IT'ga sozlash vazifasi + lid `won` + lid tarixi.
  Markaz ma'lumoti xato bo'lsa hech narsa yozilmaydi; ikki marta bosilsa ham bitta markaz yaratiladi (`409`).
- **Statistika** (`/stats`, doiraga qarab): bosqichlar bo'yicha soni, ochiq lidlar summasi, shu oy
  sotilganlar (soni, summasi), konversiya (sotildi / (sotildi + rad etildi)), muddati o'tgan keyingi
  qadamlar (Toshkent kalendar kuni bo'yicha). `/manager-stats` — menejerlar reytingi.

## Moliya (`/finance/*`, `/transactions`)

Faqat direktor: o'qish — `finance:view`, kiritish — `finance:manage` (IT va sotuv → `403`).

| So'rov | Izoh |
|---|---|
| `GET /finance/summary` | G'azna qoldig'i, shu va o'tgan oy kirim/chiqim, shu yil |
| `GET /finance/monthly?months=12` | Oxirgi N oy (1–36), eskidan yangiga; yozuvi yo'q oy — nollar bilan |
| `GET /finance/breakdown?type=&from=&to=` | Toifalar bo'yicha summa va ulush (%), kattasidan kichigiga |
| `GET /transactions`, `/transactions/:id` | Filtr: `type`, `category`, `method`, `status`, `from`/`to`, `search`; saralash: `date`, `amount` |
| `GET /transactions/totals` | Ro'yxat filtri bo'yicha jami kirim/chiqim va soni |
| `POST /transactions`, `PUT /transactions/:id` | Toifa turiga mos bo'lishi kerak; summa — musbat butun son; kelajakdagi sana → `date: future` |
| `POST /transactions/:id/cancel` | Sabab majburiy (kamida 3 belgi); qayta bekor qilish → `409` |

- **O'chirish yo'q** (`DELETE` yo'q). Bekor qilingan yozuv ro'yxatda qoladi (kim, qachon, nima uchun),
  lekin qoldiq, jami va hisobotlarga kirmaydi; uni tahrirlab bo'lmaydi (`409`).
- Oy va yil — Toshkent vaqti bo'yicha (oylik guruhlash bazada `timezone: "+05:00"` bilan).
- Qidiruv: izoh, markaz nomi, bekor qilish sababi. `createdById`, `status` tanadan olinmaydi.

## Xodimlar (`/users`, `/staff-access`)

Boshqarish — `users:manage` (direktor yoki huquq topshirilgan IT xodimi), huquqni topshirish va
qaytarib olish — `users:delegate` (faqat direktor).

| So'rov | Izoh |
|---|---|
| `GET /users`, `/users/:id` | Filtr: `role`, `status` (`active` / `invited` / `blocked`), `isActive`, `search` (ism, email, telefon); saralash: `fullName`, `createdAt`, `lastLoginAt` |
| `POST /users`, `PATCH /users/:id` | Email kichik harfga, telefon `+998 XX XXX XX XX` ko'rinishiga keltiriladi; band email → `409 { email: "duplicate" }` |
| `POST /users/:id/block`, `/unblock` | Sabab majburiy (kamida 3 belgi); bloklangan xodimning sessiyalari darhol o'chadi |
| `GET /users/:id/assignments` | Bloklashdan oldin: aktiv markazlar va ochiq lidlar soni |
| `GET /users/activity?limit=20` | O'zgarishlar tarixi (1–100), eng yangisi birinchi |
| `GET`, `PUT { userId }`, `DELETE /staff-access` | Huquq holati / faqat aktiv IT xodimiga topshirish / qaytarib olish |

- **O'chirish yo'q** — faqat bloklash. Parol panelda yo'q: yangi xodim "taklif qilingan"
  (`lastLoginAt: null`, parol o'rnatilmaguncha kira olmaydi).
- O'zini bloklash yoki o'z rolini o'zgartirish → `409` (`self`); yagona aktiv direktorni
  bloklash yoki rolini o'zgartirish → `409` (`last_director`).
- Huquq topshirilgan IT xodimi direktor hisobini o'zgartira olmaydi va direktor rolini bera
  olmaydi → `403`. Huquq egasi bloklansa yoki IT rolidan chiqsa — huquq avtomatik bekor bo'ladi.
- Har bir o'zgarish `staff_activities` ga o'zgarish bilan bitta tranzaksiyada yoziladi. Xodim
  o'zgarishlari `settings.staff_access.revision` orqali ketma-ket bajariladi — ikki direktor bir
  vaqtda bir-birini bloklasa ham kamida bittasi aktiv qoladi.

## Bildirishnomalar (`/notifications`)

Har bir kirgan xodim uchun. Bildirishnomalar saqlanmaydi — har so'rovda bazadagi holatdan xodimning
ruxsatlariga qarab hisoblanadi (paneldagi demo bilan bir xil qoidalar):

| Kim | Nimani ko'radi |
|---|---|
| Direktor | Barcha markazlarning xizmat muddati (30 kun qolgan / tugagan), CRM ishlamayotgan markazlar |
| IT xodimi | Ishlamayotgan va yuklamasi yuqori serverlar, domen va SSL muddati, DNS xatosi, sozlash kutayotgan markazlar |
| Sotuv menejeri | O'z markazlarining xizmat muddati, o'z lidlaridagi muddati o'tgan va bugungi qadamlar |

| So'rov | Izoh |
|---|---|
| `GET /notifications` | `{ items, unreadCount }`; avval muhimlari (`critical` → `warning` → `info`), ichida yangilari |
| `POST /notifications/read { ids }` | Tanlanganlarni o'qilgan qilish (bir so'rovda 500 tagacha) → `204` |
| `POST /notifications/read-all` | Hammasini o'qilgan qilish → `204` |

- Matn yuborilmaydi — faqat `kind` va `params`; panel matnni lug'atdan yasaydi.
- ID barqaror: `tur:obyekt:sana` (Toshkent kuni). O'qilgan holat shu ID bo'yicha saqlanadi; faqat
  hozir mavjud bildirishnomalar saqlanadi — hal bo'lgan hodisalar ro'yxatdan o'zi chiqib ketadi.

## Sozlamalar (`/settings`)

Hammasi — `settings:manage` (IT xodimi).

| So'rov | Izoh |
|---|---|
| `GET /settings/telegram` | Ulanganmi, bot nomi, oxirgi sinov, chatlar. **Token hech qachon qaytmaydi** |
| `POST /settings/telegram/connect { token }` | Token Telegram'da tekshiriladi (`getMe`) va shifrlab saqlanadi. Rad etilsa — `400 { token: "invalid" }`; kalit yo'q — `409 { telegram: "not_configured" }` |
| `DELETE /settings/telegram` | Botni uzish — token bazadan o'chadi, chatlar qoladi |
| `POST /settings/telegram/chats`, `PATCH`/`DELETE /settings/telegram/chats/:id` | Chat ID — `-100…` yoki musbat son; takrorlansa — `409 { chatId: "duplicate" }`; kamida bitta xabar turi |
| `POST /settings/telegram/test` | Har bir aktiv chatga sinov xabari → `{ sentTo }`; bot ulanmagan — `409 { telegram: "not_connected" }`, aktiv chat yo'q — `409 { chats: "empty" }` |
| `GET /settings/system` | `{ dataSource: "api" }` |

- Demo ma'lumotda token yo'q, shuning uchun API rejimida bot "ulanmagan" ko'rinadi — IT xodimi
  tokenni panel orqali kiritadi.
- Telegram so'rovlari 10 soniyada uziladi; token so'rov manzilida bo'lgani uchun Telegram xatolari
  logga manzilsiz yoziladi. Testlarda soxta mijoz ishlatiladi (`createApp({ telegram })`).

## Fon ishlari

`JOBS_ENABLED=true` bo'lsa server bilan birga ishga tushadi. Tekshiruvlar bazadagi holatni yangilaydi —
panel bildirishnomalari ham, Telegram xabarlari ham shundan hisoblanadi.

| Ish | Har | Nima qiladi |
|---|---|---|
| `crm-check` | 5 daqiqa | Aktiv markaz CRM'iga `https://<domen>/`: javob yo'q / 5xx → `offline`, 3 soniyadan sekin → `degraded`, aks holda `online` (`pending` va `maintenance` tekshirilmaydi) |
| `domain-check` | 6 soat | DNS yozuvi (A/AAAA) → `dnsStatus`; SSL sertifikat muddati va beruvchisi 443-portdan o'qiladi |
| `server-heartbeat` | 1 daqiqa | Agenti bor, lekin 5 daqiqa metrika yubormagan server → `offline` |
| `telegram-notify` | 5 daqiqa | Yangi hodisalarni chatlarga yuboradi (pastda) |

- Bir nechta nusxa ishlasa ham ish bitta joyda bajariladi: qulf `job_locks` da (`lockedUntil`), nusxa
  yiqilsa qulf muddati o'tib o'zi ochiladi. Oxirgi natija va xato ham shu yerda (`lastError`).
- Aniqlab bo'lmagan natija (DNS server javob bermadi) bazani o'zgartirmaydi.
- Domenning ro'yxatdan o'tish muddati tashqi WHOIS xizmatisiz aniqlanmaydi — uni IT xodimi kiritadi.
- Holat o'zgargan vaqt alohida saqlanadi (`statusChangedAt`, `dnsChangedAt`): monitoring har tekshiruvda
  `lastCheckedAt` ni yangilasa ham bildirishnoma ID'si o'zgarmaydi — "o'qilgan" belgisi saqlanadi,
  Telegram'ga takror ketmaydi.

**Telegram.** Butun tizim bo'yicha hodisalar olinadi, har bir aktiv chat faqat o'zi tanlagan turlarni
oladi — yangilari bitta yig'ma xabar bo'lib (uzun ro'yxat 3500 belgidan bo'linadi, bir yurishda 100 tagacha).
Avval `telegram_deliveries` ga belgi qo'yiladi (`chatId` + hodisa ID — unikal), keyin yuboriladi:
bir hodisa bir chatga ikki marta ketmaydi. Telegram qabul qilmasa belgi olib tashlanadi — keyingi
safar qayta urinadi. Belgi 30 kun saqlanadi: hodisa shuncha vaqt hal bo'lmasa, eslatma qayta keladi.

## Monitoring agenti (`POST /api/agent/metrics`)

Har bir VPS da cron orqali har daqiqada CPU / RAM / Disk yuklamasini yuboradi
([agent/metrics-agent.sh](agent/metrics-agent.sh) — `sh`, `awk`, `df`, `curl`).

1. Backend'da kalit: `npm run agent:key -- vps-hel-01` (kalit bir marta ko'rsatiladi, bazada faqat
   SHA-256 xeshi; qayta chaqirilsa — yangi kalit, eskisi ishlamaydi).
2. Serverda: skriptni `/opt/crm/metrics-agent.sh` ga ko'chirib, `chmod +x`, cron'ga qo'shish:

```
* * * * * CRM_API_URL=https://panel.markaz.uz/api CRM_AGENT_KEY=crm_agent_... /opt/crm/metrics-agent.sh
```

- So'rov: `Authorization: Bearer crm_agent_…`, tana `{ cpu, ram, disk, uptimeSeconds }` (foiz 0–100).
  Noma'lum kalit → `401`, noto'g'ri qiymat → `400`, muvaffaqiyat → `204`. Bitta serverdan 10 soniyada
  bittadan ko'p → `429` (kalit sizib chiqsa ham bazani to'ldirib bo'lmaydi).
- Server holati yuklamadan: CPU yoki RAM ≥ 85% yoki disk ≥ 90% → `warning`, aks holda `online`.
  Texnik ishdagi (`maintenance`) server holati o'zgartirilmaydi.
- Agent ulangandan keyin `GET /servers/:id/metrics` shu serverning haqiqiy qiymatlarini beradi.

## Qoidalar

- **Xato javobi** — panel bilan bir xil: `{ code, message?, fieldErrors? }`.
  Kodlar: `validation` 400, `unauthorized` 401, `forbidden` 403, `not_found` 404, `conflict` 409,
  `too_many_requests` 429, `unavailable` 503 (tashqi xizmat, masalan Telegram, javob bermadi), `unknown` 500. Kutilgan xato — `throw new AppError("conflict")`; kutilmagan xatoning tafsiloti
  faqat logga yoziladi, mijozga `{ code: "unknown" }` boradi.
- **Kiruvchi ma'lumot** faqat `parseOrThrow(schema, req.body)` orqali. Maydon xatolari panel
  tushunadigan kodlarga o'giriladi: bo'sh → `required`, noto'g'ri → `invalid`, maxsus qoida →
  `refine(fn, { params: { code: "future" } })`.
- **TypeScript**: import'larda `.ts` kengaytmasi; `enum`, `namespace`, constructor parametr-xususiyatlari
  ishlatilmaydi (Node ularni o'chira olmaydi). Tiplar — `import type`.
- **Maxfiy ma'lumot**: parol, token, baza manzili faqat `.env` da. Logda cookie, parol va tokenlar yashiriladi.
- Query parametrlari faqat oddiy satr (`?a[$gt]=` kabi obyektlar o'tmaydi); javoblar `Cache-Control: no-store`.

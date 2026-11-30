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
| `npm test` | Barcha testlar (vaqtinchalik baza o'zi ko'tariladi va o'chiriladi) |
| `npm run typecheck` | TypeScript tiplarini tekshirish |

## Muhit o'zgaruvchilari

`.env.example` ga qarang. Ishga tushishda tekshiriladi (`src/config/env.ts`) — xato bo'lsa server
qaysi o'zgaruvchi noto'g'riligini aytib to'xtaydi. `MONGODB_URI` qiymati logga va xato xabariga
hech qachon yozilmaydi.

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
│   └── schema-helpers.ts
├── http/            # errors.ts (AppError), error-handler.ts, validate.ts (Zod → fieldErrors)
├── lib/logger.ts    # pino, maxfiy maydonlar yashiriladi
├── routes/health.ts # GET /api/health
└── modules/         # Har modulda: constants.ts (enum'lar) + *.model.ts (Mongoose)
    ├── users/           # user, staff-activity, staff-access
    ├── centers/         # center, center-activity
    ├── infrastructure/  # server, domain, it-task
    ├── sales/           # lead, lead-activity
    ├── finance/         # transaction
    ├── settings/        # telegram-settings
    └── notifications/   # bildirishnoma turlari
scripts/             # local-db.ts, seed.ts, indexes.ts, mongod-binary.ts
test/                # *.test.ts + helpers/ (vaqtinchalik MongoDB, test server)
```

## Ma'lumotlar bazasi

Kolleksiyalar panelning demo bazasi bilan bir xil ([demo-data](../crm-sotuv-paneli/demo-data)):
`users`, `servers`, `centers`, `center_activities`, `domains`, `it_tasks`, `leads`, `lead_activities`,
`transactions`, `staff_activities`, `settings` (`staff_access` va `telegram` hujjatlari).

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

Baza bo'sh bo'lmasa seed rad etadi (`-- --reset` bilan qaytadan yuklanadi). `NODE_ENV=production`
da umuman ishlamaydi. Demo xodimlarda hozircha parol yo'q — kirish 3-bosqichda (auth) qo'shiladi.

## Qoidalar

- **Xato javobi** — panel bilan bir xil: `{ code, message?, fieldErrors? }`.
  Kodlar: `validation` 400, `unauthorized` 401, `forbidden` 403, `not_found` 404, `conflict` 409,
  `unknown` 500. Kutilgan xato — `throw new AppError("conflict")`; kutilmagan xatoning tafsiloti
  faqat logga yoziladi, mijozga `{ code: "unknown" }` boradi.
- **Kiruvchi ma'lumot** faqat `parseOrThrow(schema, req.body)` orqali. Maydon xatolari panel
  tushunadigan kodlarga o'giriladi: bo'sh → `required`, noto'g'ri → `invalid`, maxsus qoida →
  `refine(fn, { params: { code: "future" } })`.
- **TypeScript**: import'larda `.ts` kengaytmasi; `enum`, `namespace`, constructor parametr-xususiyatlari
  ishlatilmaydi (Node ularni o'chira olmaydi). Tiplar — `import type`.
- **Maxfiy ma'lumot**: parol, token, baza manzili faqat `.env` da. Logda cookie, parol va tokenlar yashiriladi.
- Query parametrlari faqat oddiy satr (`?a[$gt]=` kabi obyektlar o'tmaydi); javoblar `Cache-Control: no-store`.

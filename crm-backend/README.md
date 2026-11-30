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
├── db/mongo.ts      # MongoDB ulanishi, ping, mongodb+srv uchun DNS
├── http/            # errors.ts (AppError), error-handler.ts, validate.ts (Zod → fieldErrors)
├── lib/logger.ts    # pino, maxfiy maydonlar yashiriladi
├── routes/health.ts # GET /api/health
└── modules/         # (2-bosqichdan) auth, centers, infrastructure, sales, finance, users, ...
scripts/             # local-db.ts (lokal MongoDB), mongod-binary.ts
test/                # *.test.ts + helpers/ (vaqtinchalik MongoDB, test server)
```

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

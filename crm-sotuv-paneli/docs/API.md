# API shartnomasi (backend uchun)

Panel ma’lumotni faqat **service interfeyslari** orqali oladi (`src/modules/*/api/*.service.ts`).
Hozir ular demo (mock) bilan ishlaydi. Backend tayyor bo‘lganda har bir modul uchun adapter yoziladi
(`*.api.ts`) — har bir service metodi bitta HTTP so‘rovga mos keladi. Quyidagi endpoint'lar —
**taklif**: backend'ingizda nomlar boshqacha bo‘lsa, faqat adapterdagi yo‘lni o‘zgartirasiz,
sahifalar o‘zgarmaydi.

- Tiplar (yagona manba): `src/modules/<modul>/types.ts`, umumiy — `src/services/core/types.ts`.
- Aniq misol ma’lumotlar: `src/constants/data.ts` va `demo-data/*.json` (`npm run demo:export`).
- Ruxsatlar jadvali: `src/config/rbac.ts`.
- Tayyor namunalar: `src/services/core/http.ts` (HTTP mijoz), `auth.api.ts`, `centers.api.ts`.

## 1. Ulash

```bash
# .env.local (loyihaga commit qilinmaydi)
NEXT_PUBLIC_DATA_SOURCE=api
NEXT_PUBLIC_API_URL=/api
API_PROXY_TARGET=http://127.0.0.1:4000   # panel /api/* ni shu backendga uzatadi
```

Brauzer faqat panel domeni bilan ishlaydi: `/api/*` so‘rovlarini Next.js backendga uzatadi
(`next.config.ts` → `rewrites`). Shuning uchun sessiya cookie'si bir domenda, CORS kerak emas.

`src/services/index.ts` → `createApiServices()` ichida modul adapterlari ulanadi. Hali yozilmagan
modul chaqirilsa — tushunarli xato qaytadi, qolganlari ishlayveradi (bosqichma-bosqich ulash mumkin).

## 2. Umumiy qoidalar

| Mavzu | Qoida |
|---|---|
| Format | JSON (`Content-Type: application/json`) |
| Sessiya | httpOnly cookie (frontend `credentials: "include"` bilan yuboradi). Token frontendda saqlanmaydi |
| ID | `_id` — 24 belgili hex satr (MongoDB ObjectId) |
| Sana | ISO 8601, UTC: `"2026-11-29T10:15:00.000Z"`. Ko‘rsatish — Asia/Tashkent (frontend) |
| Summa | so‘mda, butun son |
| Ro‘yxat so‘rovi | `page` (1 dan), `pageSize` (≤ 100), `search`, `sortBy`, `sortOrder` (`asc`/`desc`) + modul filtrlari |
| Ro‘yxat javobi | `{ items: T[], total, page, pageSize, totalPages }` |
| Sana oralig‘i | query'da `from` va `to` (ikkalasi ham kiradi) |
| Nomlar | Bazada ID saqlanadi; javobda nomlar "populate" qilinadi (`managerName`, `serverName`, `centerName`…) |

### Xatolar

Javob tanasi (hammasi ixtiyoriy): `{ "code": "...", "message": "...", "fieldErrors": { "maydon": "kod" } }`

| HTTP | `AppError.code` | Qachon |
|---|---|---|
| 400 / 422 | `validation` | Maydon xatosi. `fieldErrors` — `{ "contact.phone": "invalid" }` |
| 401 | `unauthorized` | Sessiya yo‘q yoki tugagan. Panel istalgan sahifada login’ga qaytaradi (`?next=` joriy manzil bilan) |
| 403 | `forbidden` | Ruxsat yo‘q (yoki hisob bloklangan — login'da) |
| 404 | `not_found` | Topilmadi **yoki ko‘rishga ruxsat yo‘q** (boshqa menejerning yozuvi — 403 emas, 404) |
| 409 | `conflict` | Holat to‘qnashuvi (masalan, bekor qilingan yozuvni tahrirlash, takroriy email) |
| 429 | `too_many_requests` | Urinishlar juda ko‘p (login). `Retry-After` — necha soniyadan keyin |
| 502 / 503 / 504 | `unavailable` | Vaqtinchalik: backend murojaat qilgan tashqi xizmat (Telegram) javob bermadi yoki nginx backend'ga ulana olmadi |
| tarmoq | `network` | Server javob bermadi |

`fieldErrors` kodlari panelda tarjima qilinadi: `required`, `invalid`, `duplicate`, `future`,
`date_order`, `self`, `last_director`, `not_connected`, `not_configured`, `empty`.

### Ruxsatlar va "samarali ruxsatlar"

Har bir so‘rovda backend **o‘zi** tekshiradi (frontenddagi tekshiruv — faqat qulaylik).
Samarali ruxsatlar = rol ruxsatlari (`ROLE_PERMISSIONS`) + direktor topshirgan huquq
(hozircha faqat `users:manage`, faqat aktiv IT xodimiga). `GET /auth/me` aynan shu ro‘yxatni qaytaradi.

Ma’lumot darajasidagi qoidalar:

- **Sotuv menejeri** faqat o‘ziga biriktirilgan markaz va lidlarni ko‘radi (`managerId = o‘zi`);
  boshqasini so‘rasa — `404`.
- **Markaz javobidagi qismlar** ruxsat bo‘lsagina keladi, aks holda maydon umuman yo‘q:
  `contact` — `centers:contact:view`, `business` — `centers:business:view`,
  `technical` — `centers:technical:view`.
- Direktor lidlarni faqat ko‘radi (`leads:view:all`), o‘zgartira olmaydi.

## 3. Endpoint'lar

### Auth (`AuthService`)

| Metod | Yo‘l | Service | Izoh |
|---|---|---|---|
| POST | `/auth/login` | `login({ email, password })` | → `SessionUser`. Noto‘g‘ri → 401, bloklangan → 403, ko‘p urinish → 429 |
| POST | `/auth/logout` | `logout()` | → 204 |
| GET | `/auth/me` | `getSession()` | → `SessionUser` (`permissions` bilan) yoki 401 |

`SessionUser`: `{ _id, fullName, email, role, permissions: Permission[] }`.

Sessiya — httpOnly cookie `crm_session` (`SameSite=Lax`, production'da `Secure`). Bazada tokenning
o‘zi emas, xeshi saqlanadi; faol bo‘lmasa 7 kunda, har holda 30 kunda tugaydi. Xodim bloklansa —
keyingi so‘rovdayoq 401. Login: 15 daqiqada bitta email'ga bitta IP'dan 5 ta, bitta IP'dan 20 ta, bitta
email'ga jami 50 ta urinish. O‘zgartiruvchi so‘rov boshqa saytdan (`Sec-Fetch-Site: cross-site`/`same-site`) → 403.

### Markazlar (`CentersService`) — `src/modules/centers/types.ts`

| Metod | Yo‘l | Service | Ruxsat |
|---|---|---|---|
| GET | `/centers` | `list(params)` | `centers:view:all` yoki `centers:view:own` |
| GET | `/centers/stats` | `getStats()` | ↑ |
| GET | `/centers/filter-options` | `getFilterOptions()` | ↑ |
| GET | `/centers/:id` | `getById(id)` | ↑ (o‘ziniki bo‘lmasa — 404) |
| GET | `/centers/:id/activity` | `getActivity(id)` | ↑ |
| POST | `/centers` | `create(input)` | `centers:create` |
| PATCH | `/centers/:id` | `update(id, input)` | `centers:edit:own` (faqat o‘z markazi) |
| PUT | `/centers/:id/service` | `updateService(id, { startDate, endDate })` | `centers:service:manage` yoki o‘z markazi |
| PATCH | `/centers/:id/technical` | `updateTechnical(id, { domain, serverId, crmVersion })` | `centers:technical:manage` |
| POST | `/centers/:id/status` | `setStatus(id, status, reason)` | `centers:toggle-status`; `inactive` uchun `reason` majburiy |

Filtrlar: `status`, `serviceState` (`active`/`expiring`/`expired`), `city`, `crmStatus`, `serverId`
(oxirgi ikkisi faqat `centers:technical:view` bilan); `sortBy`: `name`, `city`, `connectedAt`, `serviceEndDate`.
Markaz **o‘chirilmaydi** — faqat noaktiv qilinadi. Yangi markaz yaratilganda IT'ga "setup" vazifasi qo‘shiladi.

### Infratuzilma (`InfrastructureService`) — `src/modules/infrastructure/types.ts`

| Metod | Yo‘l | Service | Ruxsat |
|---|---|---|---|
| GET | `/infrastructure/overview` | `getOverview()` | `infrastructure:view` |
| GET | `/servers` | `listServers(params)` | `infrastructure:view` |
| GET | `/servers/:id` | `getServer(id)` | `infrastructure:view` |
| POST | `/servers` | `createServer(input)` | `infrastructure:manage` |
| PATCH | `/servers/:id` | `updateServer(id, input)` | `infrastructure:manage` |
| GET | `/servers/:id/metrics?range=1h\|24h\|7d` | `getServerMetrics(id, range)` | `infrastructure:view` |
| GET | `/domains` | `listDomains(params)` | `infrastructure:view` |
| PATCH | `/domains/:id` | `updateDomain(id, { autoRenew, registrar, expiresAt })` | `infrastructure:manage` |
| GET | `/it-tasks` | `listTasks(params)` | `infrastructure:view` |
| POST | `/it-tasks/:id/status` | `setTaskStatus(id, status)` | `infrastructure:manage` |

Metrikalar: `MetricPoint[]` — `{ timestamp, cpu, ram, disk }` (foiz, 0–100). Metrika agenti ulangan serverda —
haqiqiy qiymatlar (agent jim bo‘lgan bo‘laklar ro‘yxatda bo‘lmaydi, ya’ni nuqtalar soni kam bo‘lishi mumkin),
agentsiz serverda — demo qiymatlar. Server `status`, `usage` va CRM, DNS, SSL holatlarini backend'ning fon
ishlari yozadi (crm-backend/README.md → "Fon ishlari").

### Sotuv (`SalesService`) — `src/modules/sales/types.ts`

| Metod | Yo‘l | Service | Ruxsat |
|---|---|---|---|
| GET | `/leads` | `listLeads(params)` | `leads:view:all` yoki `leads:view:own` |
| GET | `/leads/stats` | `getStats()` | ↑ |
| GET | `/leads/manager-stats` | `getManagerStats()` | `leads:view:all` (direktor) |
| GET | `/leads/:id` | `getLead(id)` | ↑ (o‘ziniki bo‘lmasa — 404) |
| POST | `/leads` | `createLead(input)` | `leads:manage:own` |
| PATCH | `/leads/:id` | `updateLead(id, input)` | o‘z lidi |
| POST | `/leads/:id/stage` | `moveStage(id, stage, lostReason)` | o‘z lidi; `won` bu yerda emas; `lost` uchun sabab majburiy |
| POST | `/leads/:id/convert` | `convertLead(id, { service, website, dealAmount })` | o‘z lidi + `centers:create` → `{ lead, center }` |
| GET | `/leads/:id/activities` | `listActivities(id)` | ko‘rish ruxsati |
| POST | `/leads/:id/activities` | `addActivity(id, { type, text })` | o‘z lidi |

Filtrlar: `stage`, `source`, `managerId` (direktor), `nextActionBefore` (ISO — bugungi ishlar);
`sortBy`: `stageChangedAt`, `createdAt`, `centerName`, `dealAmount`, `nextActionDueAt`.
"Muddati o‘tgan" — Toshkent kalendar kuni bo‘yicha.

### Moliya (`FinanceService`, faqat direktor) — `src/modules/finance/types.ts`

| Metod | Yo‘l | Service | Ruxsat |
|---|---|---|---|
| GET | `/finance/summary` | `getSummary()` | `finance:view` |
| GET | `/finance/monthly?months=12` | `getMonthly(months)` | `finance:view` |
| GET | `/finance/breakdown?type=&from=&to=` | `getBreakdown(type, range)` | `finance:view` |
| GET | `/transactions` | `listTransactions(params)` | `finance:view` |
| GET | `/transactions/totals` | `getTotals(params)` | `finance:view` |
| GET | `/transactions/:id` | `getTransaction(id)` | `finance:view` |
| POST | `/transactions` | `createTransaction(input)` | `finance:manage` |
| PUT | `/transactions/:id` | `updateTransaction(id, input)` | `finance:manage`; bekor qilingan → 409 |
| POST | `/transactions/:id/cancel` | `cancelTransaction(id, reason)` | `finance:manage`; qayta → 409 |

Yozuv **o‘chirilmaydi** (`DELETE` yo‘q). `status: active | cancelled`; ko‘rsatkich, qoldiq va
hisobotlar faqat `active` dan. Kelajakdagi sana → `validation` (`date: future`).
Filtrlar: `type`, `category`, `method`, `status`, `from`/`to`, `search` (izoh, markaz, bekor qilish sababi).

### Xodimlar (`UsersService`) — `src/modules/users/types.ts`

| Metod | Yo‘l | Service | Ruxsat |
|---|---|---|---|
| GET | `/users` | `list(params)` | `users:manage` |
| GET | `/users/:id` | `getById(id)` | `users:manage` |
| POST | `/users` | `create({ fullName, email, phone, role })` | `users:manage` |
| PATCH | `/users/:id` | `update(id, input)` | `users:manage` |
| POST | `/users/:id/block` | `block(id, reason)` | `users:manage` |
| POST | `/users/:id/unblock` | `unblock(id)` | `users:manage` |
| GET | `/users/:id/assignments` | `getAssignments(id)` | `users:manage` |
| GET | `/users/activity?limit=20` | `listActivity(limit)` | `users:manage` |
| GET | `/staff-access` | `getStaffAccess()` | `users:manage` yoki `users:delegate` |
| PUT | `/staff-access` | `grantStaffAccess(userId)` | `users:delegate` (faqat direktor) |
| DELETE | `/staff-access` | `revokeStaffAccess()` | `users:delegate` |

Qoidalar: xodim **o‘chirilmaydi**; parol panelda yo‘q (yangi xodimga kirish ma’lumotini backend
yuboradi, `lastLoginAt: null` — "taklif yuborilgan"). O‘zini bloklash / o‘z rolini o‘zgartirish,
yagona aktiv direktorni bloklash / rolini o‘zgartirish → 409. Huquq topshirilgan IT xodimi direktor
hisobini o‘zgartira olmaydi va direktor rolini bera olmaydi → 403. Huquq egasi bloklansa yoki roli
o‘zgarsa — huquq avtomatik bekor qilinadi. Har bir o‘zgarish `staff_activities` ga yoziladi.

### Bildirishnomalar (`NotificationsService`)

| Metod | Yo‘l | Service |
|---|---|---|
| GET | `/notifications` | `list()` → `{ items, unreadCount }` |
| POST | `/notifications/read` | `markRead(ids)` |
| POST | `/notifications/read-all` | `markAllRead()` |

Bildirishnomalar foydalanuvchining roli va ruxsatlari bo‘yicha backend'da hisoblanadi. Matn
yuborilmaydi — faqat `kind` va `params`; panel matnni lug‘atdan yasaydi (`notifications.kinds.*`).
Turlar ro‘yxati: `src/modules/notifications/types.ts`, guruhlari: `notifications/kinds.ts`.

### Sozlamalar (`SettingsService`, IT xodimi)

| Metod | Yo‘l | Service |
|---|---|---|
| GET | `/settings/telegram` | `getTelegram()` |
| POST | `/settings/telegram/connect` | `connectTelegram(token)` |
| DELETE | `/settings/telegram` | `disconnectTelegram()` |
| POST | `/settings/telegram/chats` | `addTelegramChat(input)` |
| PATCH | `/settings/telegram/chats/:id` | `updateTelegramChat(id, input)` |
| DELETE | `/settings/telegram/chats/:id` | `removeTelegramChat(id)` |
| POST | `/settings/telegram/test` | `sendTelegramTest()` → `{ sentTo }` |
| GET | `/settings/system` | `getSystemInfo()` |

Hammasi — `settings:manage`. **Bot tokeni faqat yoziladi**: backend saqlaydi, hech bir javobda
qaytarmaydi (`TelegramSettings` da token maydoni yo‘q). Xabarlarni backend yuboradi: har bir chat
uchun `kinds` ro‘yxatidagi bildirishnoma turlari; webhook ham backend'da sozlanadi.
`connect`: token Telegram'da tekshiriladi (rad etilsa — 400 `token: invalid`); serverda shifrlash
kaliti bo‘lmasa — 409 `telegram: not_configured`. `test`: bot ulanmagan — 409 `telegram: not_connected`,
aktiv chat yo‘q — 409 `chats: empty`.
`resetDemoData` — faqat demo rejim, API'da kerak emas.

## 4. Telegram webhook (kelajak uchun)

Bildirishnoma turlari panel va Telegram uchun **bitta** (`NotificationKind`). Backend hodisa yuz
berganda (masalan, server ishlamay qoldi) `kind` + `params` yaratadi va:

1. panel uchun foydalanuvchilarga bildirishnoma sifatida saqlaydi;
2. `settings.telegram.chats` dan shu `kind` yoqilgan aktiv chatlarga xabar yuboradi.

Bot buyruqlari (masalan, `/status`) qabul qilinadigan webhook — backend'ning ichki endpoint'i,
panel unga murojaat qilmaydi.

# CRM Sotuv paneli

O‘quv markazlari CRM tizimini boshqa markazlarga ulash va ularni bitta joydan boshqarish
uchun markaziy admin panel (faqat frontend).

Panelda faqat markaz va unga tegishli texnik ma’lumotlar ko‘rinadi: domen, server/VPS, IP,
CRM holati, xizmat muddati, aktiv/noaktiv holati. Markazlarning ichki CRM ma’lumotlari
(o‘quvchilar, guruhlar, to‘lovlar, o‘qituvchilar) **ko‘rsatilmaydi**.

> **Backend yo‘q.** Loyihada backend manzili, kalit yoki server ma’lumoti saqlanmaydi.
> Hozircha barcha ma’lumotlar demo (mock). Real API'ni loyiha egasi o‘zi ulaydi.

## Texnologiyalar

- Next.js 16 (App Router, Cache Components), React 19, TypeScript
- Tailwind CSS 4, shadcn/ui (Radix, "new-york" uslubi), lucide-react ikonlari
- TanStack Query 5 (ma’lumot keshi), React Hook Form + Zod 4 (formalar)
- recharts 3.8.0 (grafiklar), @dnd-kit/core 6.3.1 (lidlar doskasi), cmdk (Ctrl+K qidiruv), sonner (xabarlar)
- Shriftlar: Inter (matn), JetBrains Mono (IP, domen va texnik qiymatlar)

## Ishga tushirish

```bash
npm install
cp .env.example .env.local
npm run dev        # http://localhost:3000
```

Boshqa buyruqlar:

| Buyruq | Nima qiladi |
|---|---|
| `npm run build` / `npm run start` | Production build va uni ishga tushirish |
| `npm run lint` | ESLint |
| `npm run demo:export` | Demo ma’lumotlar nusxasi: `src/constants/data.ts` va `demo-data/*.json` (backend uchun) |

Next.js standart holatda Vercel'ga anonim statistika yuboradi. Har bir kompyuter yoki serverda
bir marta o‘chirib qo‘ying:

```bash
npx next telemetry disable
```

## Papka tuzilmasi

```
src/
├── app/            # Faqat routing (sahifalar, layout'lar). Biznes logika bu yerda emas.
├── modules/        # Biznes modullari: auth, centers, infrastructure, sales, finance, users,
│                   #   notifications, settings. Har biri: api/ (service + mock + api adapter),
│                   #   hooks/, components/, views/, types.ts, schemas.ts
├── services/       # Service registry (mock ↔ api), core/ (xatolar, tiplar, HTTP mijoz), mock/ (demo baza)
├── shared/
│   ├── ui/         # shadcn/ui primitivlari (Button, Card, Dialog, Sidebar, ...)
│   ├── components/ # Qayta ishlatiladigan kompozit komponentlar (DataTable, StatCard, ...)
│   ├── hooks/      # Umumiy hook'lar (URL holati, debounce, xato matni)
│   ├── lib/        # Yordamchi funksiyalar (sana, son, CSV, matn)
│   └── theme/      # Yorug‘/qorong‘i mavzu (miltillashsiz)
├── i18n/           # Tarjimalar (hozircha o‘zbek tili, boshqa tillarga tayyor)
├── config/         # env, ruxsatlar (rbac), sahifa qoidalari (routes), menyu (navigation)
├── constants/      # data.ts — demo ma’lumotlar nusxasi (backend uchun, ilova ishlatmaydi)
└── providers/      # Ilova bo‘ylab React provider'lar
docs/API.md         # Backend uchun API shartnomasi
demo-data/          # Demo ma’lumotlar — MongoDB kolleksiyalari bo‘yicha JSON
scripts/            # export-demo-data.ts
```

## Ma’lumotlar qatlami (service layer)

```
Sahifa / komponent
   └─ modul hook'i            useCenters(), useLeads(), useFinanceSummary() ...   (TanStack Query)
        └─ services.<modul>    src/services/index.ts — mock yoki real API tanlanadi
             ├─ *.mock.ts      hozir: brauzerdagi demo baza (localStorage)
             └─ *.api.ts       keyin: siz yozadigan real API implementatsiyasi
```

- Har bir modulda `api/<modul>.service.ts` — **shartnoma (interfeys)**. Real API shu interfeysni
  amalga oshiradi, sahifalar o‘zgarmaydi.
- Komponentlar `services` ni to‘g‘ridan-to‘g‘ri chaqirmaydi — faqat `modules/*/hooks/` orqali.
- Mock service o‘zini backend kabi tutadi: rol bo‘yicha filtrlaydi, ruxsat yo‘q bo‘lsa
  `forbidden`, boshqa menejerning yozuvi uchun `not_found` qaytaradi, maydonlarni tekshiradi.
- Xatolar: `AppError` (`unauthorized`, `forbidden`, `not_found`, `validation`, `conflict`,
  `network`, `unknown`). Matni `errors.<kod>` lug‘atidan olinadi.
- Rollar va ruxsatlar: `src/config/rbac.ts` — backend ham **aynan shu jadval** bo‘yicha tekshirishi kerak.

### Backend'ni ulash

To‘liq shartnoma — **[docs/API.md](docs/API.md)**: barcha endpoint'lar, ruxsatlar, xato formati.

1. `.env.local`: `NEXT_PUBLIC_DATA_SOURCE=api`, `NEXT_PUBLIC_API_URL=<backend manzili>`.
2. Har bir modul uchun adapter (`src/modules/<modul>/api/<modul>.api.ts`). Tayyor namunalar:
   `auth.api.ts`, `centers.api.ts`; umumiy HTTP mijoz — `src/services/core/http.ts`
   (cookie bilan ishlaydi, HTTP xatolarini `AppError` ga o‘giradi).
3. `src/services/index.ts` → `createApiServices()` da adapterni ulang. Hali ulanmagan modullar
   tushunarli xato beradi — backend'ni modulma-modul ulash mumkin.
4. Boshlang‘ich ma’lumot uchun: `demo-data/*.json` (MongoDB'ga `mongoimport` bilan, `demo-data/README.md`).

### Modullar

| Modul | Nima | Kim ko‘radi |
|---|---|---|
| `centers` | O‘quv markazlari, xizmat muddati, faoliyat tarixi | Hamma (sotuv — faqat o‘zinikini) |
| `infrastructure` | VPS/serverlar, monitoring, domen va SSL, IT vazifalari | IT |
| `sales` | Lidlar (Yangi → Aloqa → Demo → Muzokara → Sotildi / Rad etildi) | Sotuv (o‘zinikini), direktor (hammasi) |
| `finance` | G‘azna: kirim/chiqim (o‘chirilmaydi — sabab bilan bekor qilinadi), oylik hisobotlar | Direktor |
| `users` | Panel xodimlari, rollari, bloklash, huquq topshirish | Direktor (+ huquq topshirilgan IT xodimi) |
| `notifications` | Bildirishnomalar (rolga qarab), Telegram ham shu turlardan | Hamma |
| `settings` | Telegram bot va chatlar, texnik ma’lumotlar | IT |
| `auth` | Kirish, sessiya, samarali ruxsatlar | Hamma |

Markaz javobidagi `business` (mas’ul shaxs, menejer) va `technical` (domen, server, IP)
qismlari ruxsat bo‘lsagina keladi — backend ruxsati yo‘q foydalanuvchiga ularni yubormasligi kerak.

### Demo baza

Demo ma’lumotlar brauzerning localStorage'ida (`crm-demo-db`) saqlanadi — qo‘shgan/o‘zgartirgan
narsalaringiz sahifa yangilanganda yo‘qolmaydi. Boshlang‘ich holatga qaytarish:
`localStorage.removeItem("crm-demo-db")` yoki `resetDb()` (`src/services/mock/db.ts`).

## Kirish va ruxsatlar (Auth + RBAC)

Demo rejimda (`NEXT_PUBLIC_DATA_SOURCE=mock`) login sahifasida har bir rol uchun tez kirish
tugmalari bor. Barcha demo hisoblar paroli: `demo1234`.

| Email | Rol |
|---|---|
| `direktor@demo.test` | Bosh direktor |
| `it@demo.test` | IT xodimi |
| `sotuv1@demo.test`, `sotuv2@demo.test`, `sotuv3@demo.test` | Sotuv menejeri |
| `it2@demo.test` | IT xodimi (bloklangan — xato xabarini ko‘rish uchun) |

Himoya qatlamlari (har biri keyingisini almashtirmaydi, to‘ldiradi):

1. **Proxy** (`src/proxy.ts`) — cookie bo‘yicha tezkor tekshiruv: kirmagan → `/login?next=…`,
   ruxsat yo‘q bo‘lim → 403 sahifa (manzil o‘zgarmaydi).
2. **SessionGate** — sessiyani aniqlaydi, `useSession()` beradi.
3. **RouteGuard** — sahifa darajasida rol tekshiruvi (client navigatsiya uchun ham).
4. **`<Can>` / `usePermission()`** — tugma, ustun, bo‘limlarni rolga qarab ko‘rsatish.
5. **Service / API** — ma’lumot darajasida filtr. **Eng muhim qatlam** — backend ham shunday qilishi shart.

Sahifa → ruxsat qoidalari: `src/config/routes.ts`. Menyu ham shu qoidalardan hisoblanadi
(`src/config/navigation.ts`), alohida sozlash shart emas.

**Samarali ruxsatlar.** Sessiyadagi `user.permissions` = rol ruxsatlari + direktor topshirgan
huquqlar (`resolvePermissions()` — `src/config/rbac.ts`). Menyu, sahifa (`canAccessPath`), `<Can>`
va service tekshiruvi shu ro‘yxatdan foydalanadi. Backend `GET /auth/me` javobida aynan shu
`permissions` ro‘yxatini qaytarishi kerak.

**Real backend ulanganda:** `src/modules/auth/proxy-session.ts` da demo cookie o‘rniga
imzolangan sessiya tokeni (JWT, httpOnly cookie) tekshiriladi; `auth.api.ts` da
`login` / `logout` / `getSession` (`GET /auth/me`) yoziladi.

## Dizayn tizimi

| Komponent | Joyi | Vazifasi |
|---|---|---|
| `PageHeader` | `shared/components/page-header.tsx` | Sahifa sarlavhasi, izoh, amal tugmalari |
| `StatCard` | `shared/components/stat-card.tsx` | Ko‘rsatkich kartasi (qiymat, izoh, ikonka, rang, havola) |
| `StatusBadge` | `shared/components/status-badge.tsx` | Holat belgisi; ranglar: `success`, `warning`, `danger`, `info`, `neutral`, `primary` |
| Modul belgilari | `modules/*/components/*-badge*.tsx` | `CrmStatusBadge`, `ServerStatusBadge`, `LeadStageBadge` va h.k. — ranglar bir joyda |
| `DataTable` | `shared/components/data-table/` | Jadval: server tomonida saralash/sahifalash, skelet, bo‘sh holat, qator bosish |
| `SearchInput` | `shared/components/search-input.tsx` | Kechiktirilgan (debounce) qidiruv maydoni |
| `EmptyState`, `ErrorState` | `shared/components/` | Bo‘sh va xato holatlari ("Qayta urinish" bilan) |
| `ConfirmDialog` | `shared/components/confirm-dialog.tsx` | Muhim amaldan oldin tasdiqlash |

Panel qobig‘i (`app/(panel)/_components/`): yig‘iladigan yon menyu (Ctrl+B, holati eslab
qolinadi; telefonda chetdan chiqadi), sahifa yo‘li, tezkor qidiruv (Ctrl+K / ⌘K —
bo‘limlar, markazlar, mavzu), bildirishnomalar.

**Bildirishnomalar** (`modules/notifications`) rolga qarab hisoblanadi: direktor — xizmat
muddati va ishlamayotgan CRM; IT — server, SSL, domen, DNS, sozlash kutayotgan markazlar;
sotuv — o‘z markazlari muddati va lidlar bo‘yicha qadamlar. Matn shabloni
`notifications.kinds.<tur>` da — 9-bosqichda Telegram xabarlari ham shu turlardan.

## Markazlar moduli

| Sahifa | Kim | Nima |
|---|---|---|
| `/centers` | Hamma (sotuv — o‘zinikini) | Ro‘yxat: qidiruv, filtrlar, saralash, sahifalash (holat URL'da), CSV eksport |
| `/centers/new` | Sotuv | Yangi markaz (IT'ga sozlash vazifasi avtomatik) |
| `/centers/[id]` | Hamma | Umumiy · Texnik (IT, direktor) · Faoliyat tarixi |
| `/centers/[id]/edit` | Sotuv (o‘z markazi) | Tahrirlash |

Markaz sahifasidagi amallar: **muddatni uzaytirish** (direktor — istalgan, sotuv — o‘ziniki),
**noaktiv/aktiv qilish** (direktor, noaktivda sabab majburiy), **texnik ma’lumotlar** (IT: domen,
server, CRM versiyasi). CSV — Excel uchun `;` ajratgich va UTF-8 BOM bilan, Excel formula
hujumidan himoyalangan.

## IT moduli (`/infrastructure`)

| Sahifa | Nima |
|---|---|
| `/infrastructure` | Umumiy: ko‘rsatkichlar, serverlar yuklamasi, muddati yaqin domen/SSL, ochiq vazifalar (IT bosh sahifasi ham shu) |
| `/infrastructure/servers` | Serverlar: qidiruv, holat/provayder filtri, CPU/RAM bo‘yicha saralash |
| `/infrastructure/servers/[id]` | Monitoring grafigi (1 soat / 24 soat / 7 kun, jadval ko‘rinishi), xususiyatlar, shu serverdagi markazlar |
| `/infrastructure/servers/new`, `…/[id]/edit` | Server qo‘shish va tahrirlash (IP, nom formati tekshiriladi) |
| `/infrastructure/domains` | Domen va SSL muddatlari, DNS holati, avto-uzaytirish |
| `/infrastructure/tasks` | Vazifalar doskasi: bajarilishi kerak → jarayonda → bajarildi |

Monitoring grafigi `recharts` (shadcn chart) asosida. Ranglar dataviz palitrasidan olingan va
yorug‘/qorong‘i fonda rang ko‘rlik (CVD) va kontrast bo‘yicha tekshirilgan. Real monitoring
ulanganda `getServerMetrics()` faqat shu `MetricPoint[]` formatida ma’lumot qaytarishi kifoya.

## Sotuv moduli (`/sales`)

| Sahifa | Kim | Nima |
|---|---|---|
| `/sales` | Sotuv (o‘zinikini), direktor (hammasi, faqat ko‘rish) | Lidlar doskasi (sudrab tashlash) yoki ro‘yxat (`?view=list`); qidiruv, manba, menejer (direktor), bosqich (ro‘yxatda) filtrlari — URL'da |
| `/sales/leads/new` | Sotuv | Yangi lid |
| `/sales/leads/[id]` | Sotuv (o‘zi), direktor | Ma’lumotlar, keyingi qadam, faoliyat tarixi (qo‘ng‘iroq, uchrashuv, demo, izoh), bosqichni o‘zgartirish |
| `/sales/leads/[id]/edit` | Sotuv (o‘z lidi) | Tahrirlash |

**Doska (drag and drop, `@dnd-kit/core`):**

- Sichqoncha bilan sudrash; telefonda — bosib turib sudrash.
- Klaviatura: `Space` — olish/qo‘yish, `←`/`→` — ustun, `Escape` — bekor qilish, `Enter` — lidni ochish.
  Ekran o‘quvchilar uchun e’lonlar o‘zbekcha.
- Sudrash vaqtida ekran pastida **"Sotildi"** va **"Rad etildi"** zonalari chiqadi — doska keng
  bo‘lsa ham ularni aylantirmasdan tashlash mumkin.
- Har bir kartada "…" menyusi — sudrashsiz bosqich o‘zgartirish (telefonda qulay).
- Bosqich o‘zgarishi optimistik: karta darhol ko‘chadi, xato bo‘lsa joyiga qaytadi.
- "Rad etildi" — sabab majburiy (tayyor variantlar bor). "Sotildi" — markaz yaratiladi
  (xizmat muddati, sayt, summa) va IT bo‘limiga sozlash vazifasi tushadi.
- "Sotildi" / "Rad etildi" ustunlarida oxirgi 6 tasi, qolgani — "Yana N ta — ro‘yxatda" havolasi.

Sotuv menejerining bosh sahifasi: ko‘rsatkichlar, **bugungi va muddati o‘tgan qadamlar**,
voronka (konversiya, jarayondagi summa), **muddati tugayotgan markazlarim**.

`listLeads` parametrlari: `search`, `stage`, `source`, `managerId` (direktor), `nextActionBefore`
(bugungi ishlar), saralash `stageChangedAt | createdAt | centerName | dealAmount | nextActionDueAt`.

## Moliya moduli (`/finance`, faqat direktor)

| Tab | Nima |
|---|---|
| Umumiy | G‘azna qoldig‘i, bu oy tushum / chiqim (o‘tgan oyga nisbatan %), sof foyda va rentabellik; 12 oylik grafik (jadval ko‘rinishi bilan); toifalar bo‘yicha taqsimot; so‘nggi yozuvlar |
| Kirim-chiqimlar (`?tab=transactions`) | Qidiruv (izoh, markaz, bekor qilish sababi), davr / tur / toifa / to‘lov / holat filtrlari, saralash, filtr bo‘yicha jami kirim-chiqim, CSV |
| Hisobotlar (`?tab=reports`) | Oylik hisobot (3 / 6 / 12 / 24 oy): kirim, chiqim, sof foyda, rentabellik, jami va o‘rtacha; toifalar; CSV |

- **Yozuv o‘chirilmaydi.** Noto‘g‘ri kiritilgan yozuv sabab bilan **bekor qilinadi** (kim va qachon
  bekor qilgani saqlanadi). Bekor qilingan yozuv ro‘yxatda chizilgan holda qoladi, lekin qoldiq,
  ko‘rsatkich va hisobotlarga kirmaydi. Uni tahrirlab ham bo‘lmaydi.
- Kirim/chiqim formasi: tur, toifa (turga mos), summa, sana (kelajak sanasi mumkin emas), to‘lov
  usuli, markaz (qidirib tanlanadi, ixtiyoriy), izoh.
- Service: `listTransactions`, `getTotals` (filtr bo‘yicha jami), `getTransaction`,
  `createTransaction`, `updateTransaction`, `cancelTransaction(id, reason)`, `getSummary`,
  `getMonthly(months)`, `getBreakdown(type, range)`. Bekor qilingan yozuvda `updateTransaction` va
  qayta `cancelTransaction` → `conflict`.
- CSV: manfiy son (masalan, zarar `-28025000`) son sifatida yoziladi — formula himoyasi faqat
  matnli qiymatlarga qo‘llanadi.

**Direktor bosh sahifasi:** g‘azna qoldig‘i, bu oy tushum, markazlar, jarayondagi lidlar; 6 oylik
tushum-xarajat grafigi; **"Diqqat talab qiladi"** (CRM ishlamayotgan va muddati tugayotgan
markazlar); **sotuv menejerlari natijalari** (bu oy sotilgan, jarayonda, konversiya, muddati
o‘tgan qadamlar — qator bosilsa menejerning lidlar doskasi ochiladi); so‘nggi ulangan markazlar.

## Xodimlar (`/users`)

Direktor: xodim qo‘shish, tahrirlash, rolni almashtirish, bloklash / blokdan chiqarish.

- **Xodim o‘chirilmaydi** — faqat sabab bilan bloklanadi (sabab va sana saqlanadi). Sotuv
  menejerini bloklashda unga biriktirilgan aktiv markazlar va ochiq lidlar soni ko‘rsatiladi.
- **Parol panelda yo‘q.** Yangi xodim "Taklif yuborilgan" holatida qo‘shiladi; kirish
  ma’lumotlarini backend yuboradi. Birinchi kirgandan keyin holati "Aktiv" bo‘ladi.
- O‘zini bloklash, o‘z rolini o‘zgartirish va yagona aktiv direktorni bloklash yoki rolini
  o‘zgartirish mumkin emas (`conflict`).
- **Huquqni IT xodimiga topshirish:** direktor aktiv IT xodimini tanlaydi va **tasdiqlaydi** —
  shundan keyingina u xodimlarni boshqara oladi. Cheklovlar: direktor hisoblarini o‘zgartira
  olmaydi, direktor rolini bera olmaydi, huquqni boshqaga o‘tkaza olmaydi. Direktor istalgan
  payt qaytarib oladi; xodim bloklansa yoki roli o‘zgarsa — huquq avtomatik bekor bo‘ladi.
- **So‘nggi o‘zgarishlar**: kim, kimni, nima qildi (qo‘shish, rol, bloklash, huquq).
- Service: `list`, `getById`, `create`, `update`, `block(id, reason)`, `unblock`,
  `getAssignments`, `getStaffAccess`, `grantStaffAccess(userId)`, `revokeStaffAccess`,
  `listActivity`.

## Sozlamalar (`/settings`, IT xodimi)

- **Telegram bot:** token bilan ulash / almashtirish / uzish, "Sinov xabarini yuborish".
  **Token frontendda saqlanmaydi**: u faqat `connectTelegram(token)` orqali backend'ga ketadi;
  hech bir javobda qaytmaydi. Maydon `type="password"`, ulangandan keyin va sahifadan
  chiqilganda tozalanadi. Demo rejimda token umuman hech qayerga yuborilmaydi.
- **Chatlar:** nomi, chat ID (guruh — `-100…`), yoqish/o‘chirish va qaysi bildirishnoma turlari
  yuborilishi (Markazlar / Infratuzilma / Sotuv guruhlari). Turlar `modules/notifications`
  dagi bilan bir xil (`notifications/kinds.ts`) — backend Telegram xabarini shu tur va
  `params` dan yasaydi. Webhook va yuborish — backend vazifasi.
- **Texnik ma’lumotlar:** ma’lumot manbai (mock/api), demo baza versiyasi va
  **"Demo ma’lumotlarni tiklash"** (faqat demo rejimda).

## Qoidalar

### Grid va mobil

Ichida `truncate` (bir qatorga qisqartirilgan) matn bo‘lgan grid'larga har doim `grid-cols-1`
(`minmax(0, 1fr)`) va elementlarga `min-w-0` qo‘ying — aks holda telefonda sahifa ekrandan
kengayib ketadi.

### Matnlar (i18n)

Interfeysdagi barcha matnlar `src/i18n/locales/uz/` dagi lug‘atlarda turadi.
Komponent ichiga to‘g‘ridan-to‘g‘ri matn yozilmaydi.

```tsx
// Server komponent
import { getT } from "@/i18n"
const t = getT()

// Client komponent
import { useT } from "@/i18n/client"
const t = useT()

t("common.actions.save")              // "Saqlash"
t("some.key", { count: 5 })           // "{count}" o‘rniga 5 qo‘yiladi
```

Kalitlar TypeScript orqali tekshiriladi: noto‘g‘ri kalit yozilsa, loyiha build bo‘lmaydi.
Yangi til qo‘shish tartibi `src/i18n/config.ts` faylida yozilgan.

Imlo: o‘ va g‘ uchun `‘` (U+2018), tutuq belgisi uchun `’` (U+2019).

### Demo ma’lumotlar

Demo IP manzillar faqat hujjatlar uchun ajratilgan oraliqlardan olinadi
(`192.0.2.x`, `198.51.100.x`, `203.0.113.x`, RFC 5737). Domenlar esa rezerv qilingan
`.test` zonasida bo‘ladi. Shunda demo ma’lumot tasodifan haqiqiy serverga to‘g‘ri kelmaydi.

### shadcn/ui komponentlari

`components.json` sozlangan. Komponentlar `src/shared/ui/` ga qo‘shiladi:

```bash
npx shadcn@latest add <komponent>
```

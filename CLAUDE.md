# CRM Admin Panel — Claude uchun doimiy qoidalar

## Ish qoidalari (foydalanuvchi talabi — har doim amal qil)

1. **Har bir harakatdan oldin ruxsat so'ra**: kod yozish, fayl yaratish/o'zgartirish,
   paket o'rnatish, commit, push. Ikkilangan yoki tushunmagan joyda — albatta so'ra.
2. **Ruxsatsiz HECH QACHON push qilma.**
3. **Har bir topshiriqni bosqichlarga bo'l**: ish boshida jami bosqichlar sonini ayt,
   har safar qaysi bosqichda ishlayotganingni ko'rsat (masalan: "3/10-bosqich").
4. **Har kuni soat 23:30 da** kun davomida qilingan ishlarni GitHub'ga push qilishni
   foydalanuvchiga eslat — lekin o'zing push qilma, ruxsat kut.
5. Loyiha repo ichida **alohida papkada** yuritiladi.

## Loyiha haqida

- **Maqsad**: o'quv markazlari uchun tayyor CRM'ni boshqa markazlarga ulash va ularni
  bitta joydan boshqarish uchun markaziy Admin (sotuv) panel.
- **Panelda ko'rinadigan ma'lumotlar** (faqat markaz va texnik ma'lumotlar):
  markaz nomi, domen, sayt, qaysi VPS/server, server IP, CRM ishlash holati,
  domen va server holati, ulangan sana, xizmat/obuna muddati, aktiv/noaktiv holati.
- **Imkoniyatlar**: har bir markazni alohida ko'rish, texnik ma'lumotlarini boshqarish,
  yangi markaz qo'shish, tahrirlash, aktiv/noaktiv qilish.
- **KO'RSATILMAYDI**: markazlarning ichki CRM ma'lumotlari — o'quvchilar, guruhlar,
  to'lovlar, o'qituvchilar va boshqa ichki ma'lumotlar.
- **Faqat frontend** (Next.js). Backend, API va database ishlarini foydalanuvchi o'zi qiladi.
- Hozircha **mock data**; API qatlami keyinchalik foydalanuvchining backend API'lariga
  oson ulanadigan qilib yoziladi.
- **DB**: hozircha MongoDB, keyinroq VPS'ga ko'chiriladi — ma'lumot modellari shunga mos
  bo'lsin (`_id` string, sanalar ISO formatida).
- Kelajakda **Telegram bot webhook** ulanishi mumkin — arxitekturada inobatga ol.
- Dizayn: zamonaviy, chiroyli, professional; markazlar soni ko'payganda ham
  kengaytirish oson bo'lsin.

## Tasdiqlangan qarorlar

- **Loyiha papkasi**: `crm-sotuv-paneli/` (Next.js, App Router, TypeScript).
- **Backend YO'Q**: loyihada hech qanday backend ma'lumoti, real API manzili, server
  sozlamasi bo'lmaydi. Serverdan ma'lumot kelmaydi — hammasi demo/mock data.
  VPS ma'lumotlari maxfiy, backend'ni foydalanuvchi o'zi ulaydi. Biz faqat
  service layer (interfeys) tayyorlaymiz, mock implementatsiya bilan.
- **Til**: interfeys to'liq o'zbekcha (lotin). Barcha matnlar lug'at fayllarida —
  keyin i18n (rus va boshqa tillar) qo'shishga tayyor. Kod va URL'lar inglizcha.
- **Rollar (RBAC)**: Bosh direktor, IT xodimi, Sotuv menejeri. Role-based rendering +
  route protection. Bir rolning ma'lumoti boshqa rolda umuman ko'rinmaydi.
  Mock service backend kabi rol bo'yicha filtrlaydi (keyin API-level authorization).
- **Ruxsatlar jadvali** (tasdiqlangan):
  | Bo'lim | Direktor | IT | Sotuv |
  |---|---|---|---|
  | G'azna, tushum, daromad, hisobotlar | ✅ | ❌ | ❌ |
  | Markazlar ro'yxati (nom, holat, muddat) | ✅ ko'rish | ✅ ko'rish | ✅ faqat o'zinikini |
  | Markaz mas'ul shaxsi (ism, telefon) | ✅ | ✅ | ✅ o'zinikini |
  | Xizmat muddatini uzaytirish | ✅ istalgan | ❌ | ✅ o'zinikini |
  | Yangi markaz qo'shish | ❌ | ❌ | ✅ |
  | Markaz texnik ma'lumotlari | ✅ faqat ko'rish | ✅ boshqarish | ❌ |
  | VPS, monitoring, domen, SSL | ❌ | ✅ | ❌ |
  | Mijozlar / lidlar / sotuvlar | ✅ hammasi (ko'rish) | ❌ | ✅ faqat o'zinikini |
  | Aktiv/noaktiv qilish | ✅ | ❌ | ❌ |
  | Xodimlar va rollar | ✅ | ❌ | ❌ |
  | Telegram, texnik sozlamalar | ❌ | ✅ | ❌ |
- **Obuna**: har markaz uchun faqat xizmat boshlanish va tugash sanasi
  (tariflar va to'lovlar tarixi hozircha yo'q).
- **Sotuv**: lid ko'rinishida, bir nechta bosqich bilan (Yangi → Aloqa → Demo →
  Muzokara → Sotildi / Rad etildi). Sotildi → markazga aylanadi, IT'ga sozlash vazifasi.
- **Moliya (direktor)**: demo data bilan; kirim/chiqim kiritiladi, hisobotlar shundan.
  Kirim/chiqim yozuvi **o‘chirilmaydi** — faqat sabab bilan **bekor qilinadi** (tarixda iz qoladi),
  tahrirlash mumkin. Hisobot eksporti hozircha **CSV** (boshqa formatlar keyinroq).
- **Texnik ma'lumotlar** (server, VPS, domen, SSL, CPU/RAM) — IT xodimi boshqaradi, demo data.
- **Xodimlar**: barcha amallar (qo‘shish, tahrirlash, rol, bloklash) direktorda; o‘chirish YO‘Q —
  faqat bloklash. Kerak bo‘lsa direktor xodimlarni boshqarish huquqini **IT xodimiga topshiradi**
  (faqat direktor tasdiqlagandan keyin kuchga kiradi, istalgan payt qaytarib oladi).
  Parol panelda yo‘q — backend beradi.
- **Telegram (IT)**: bot tokeni frontendda saqlanmaydi/ko‘rsatilmaydi (faqat "ulangan" holati),
  chat ID'lar, bildirishnoma turlari bo‘yicha yoqish/o‘chirish, "sinov xabari" (demo).
- **10-bosqichdan keyin**: qilingan ishlarni jadval ko‘rinishida yozib berish, keyin birma-bir muhokama.
- **Graphify**: faqat `--code-only` rejimida (offline, hech narsa tashqariga chiqmaydi).
- **Eslatma**: har kuni 23:30 (Asia/Tashkent) — push qilishni eslatish.

## Bosqichlar (jami 10)

1. Poydevor ✅  2. Ma'lumot modellari + service layer ✅  3. Auth + RBAC ✅
4. Layout + dizayn tizimi ✅ (+ bildirishnomalar)  5. Markazlar moduli ✅  6. IT moduli ✅  7. Sotuv moduli ✅
8. Direktor moduli ✅  9. Xodimlar + sozlamalar (Telegram) ✅  10. Sayqal + hujjatlar ✅

## Kod qoidalari (crm-sotuv-paneli)

- Next.js 16 — kod yozishdan oldin `node_modules/next/dist/docs/` dagi tegishli hujjatni o'qi.
- Matnlar faqat `src/i18n/locales/uz/` da (`getT()` server, `useT()` client). Imlo: o‘ g‘ — ‘, tutuq — ’.
- Ma'lumot faqat `modules/*/hooks/` → `services` → `*.service.ts` interfeysi orqali.
  Komponent `services` ni to'g'ridan-to'g'ri chaqirmaydi.
- Ruxsatlar yagona manbasi: `src/config/rbac.ts`. Mock service backend kabi filtrlaydi
  (boshqa menejer yozuvi → `not_found`, ruxsat yo'q → `forbidden`).
- Demo ma'lumot: IP faqat RFC 5737 (192.0.2.x, 198.51.100.x, 203.0.113.x), domen/email `.test`,
  telefon `+998 00 ...`. Haqiqiy server/odam ma'lumoti ishlatilmaydi.
- Sana — Asia/Tashkent bo'yicha `shared/lib/datetime.ts`; summa — `shared/lib/number.ts`.
- Next.js telemetriyasi o'chirilgan (`npx next telemetry disable`).
- Demo loginlar (parol `demo1234`): direktor@demo.test, it@demo.test, sotuv1..3@demo.test;
  it2@demo.test — bloklangan.
- Sahifa ruxsatlari: `src/config/routes.ts`; menyu: `src/config/navigation.ts`; Next.js 16 da
  middleware → `src/proxy.ts`. Cache Components yoqilgan: tark etilgan sahifa yashirin saqlanadi
  (React Activity) — maxfiy forma qiymatlarini `useLayoutEffect` cleanup'da tozalash kerak.
- UI: tayyor komponentlardan foydalan (PageHeader, StatCard, StatusBadge + modul belgilari,
  DataTable, SearchInput, EmptyState, ErrorState, ConfirmDialog). Holat ranglari faqat
  `StatusTone` orqali. Truncate'li grid → `grid-cols-1` + `min-w-0` (aks holda mobil zoom-out).
- Mobil tekshiruv: `window.innerWidth === 390` (iPhone 13) — scrollWidth bilan emas.
- Bildirishnoma turlari `modules/notifications` da; 9-bosqichda Telegram ham shulardan.
- @tanstack/react-table ishlatilmaydi (v9 API o'zgargan, bizga keragi yo'q) — o'z DataTable'imiz.
- Formalar: ID'lar `useId()` bilan (Activity tufayli ikki forma DOM'da bo'lishi mumkin); yaratish
  formasi muvaffaqiyatdan keyin `reset()`; tahrirlash formasi `key={updatedAt}`.
- Ro'yxat holati URL'da (`useQueryState`), sahifa `<Suspense>` ichida. Qidiruv — `SearchInput value=`.
- CSV eksport: ";" ajratgich, BOM, formula-injection himoyasi (`shared/lib/csv.ts`).
- Markazni noaktiv qilish — sabab majburiy. Markazni butunlay o'chirish YO'Q (foydalanuvchi
  tasdiqladi: A varianti — faqat noaktiv qilish).
- Sotuv doskasi: `@dnd-kit/core` 6.3.1 (aniq versiya). Klaviatura: Space olish/qo‘yish, ←/→ ustun,
  Enter — lidni ochish. Sudrashda pastda "Sotildi"/"Rad etildi" zonalari (`dock:` droppable).
  Bosqich o‘zgarishi — faqat `useStageMover()` orqali (won/lost dialoglari shu yerda).
  Asosiy konteyner `max-w-7xl` — 6 ustun sig‘maydi, doska gorizontal aylanadi (normal holat).
- Umumiy filtr tanlovi: `shared/components/filter-select.tsx` (`FilterSelect`, `allLabel` bilan).
- "Muddati o‘tgan" — kalendar kuni bo‘yicha (`calendarDaysUntil < 0`), bildirishnomalar bilan bir xil.
- Moliya: yozuv `status: active | cancelled`; o‘chirish metodi YO‘Q (`cancelTransaction(id, reason)`).
  Ko‘rsatkich/hisobotlar faqat `active` dan. Kirim — ko‘k (#257de0/#338ced), chiqim — to‘q sariq
  (#f47230/#e76624), ya’ni dataviz 1–2-slotlar; legend'da jami summalar + jadval ko‘rinishi.
- CSV: sof son (`-123`, `-12,5`) formula himoyasidan ozod; boshqa "=+-@" bilan boshlanuvchi matnga "'".
- `MOCK_DB_VERSION = 3` (8-bosqich: tranzaksiya holati) — seed tuzilmasi o‘zgarsa oshiriladi.
- Samarali ruxsatlar: `user.permissions` (rol + topshirilgan huquq, `resolvePermissions`). Menyu,
  `canAccessPath(permissions, path)`, `<Can>`, mock `can()` — hammasi shundan. Rol bo‘yicha
  to‘g‘ridan-to‘g‘ri tekshirma. Topshirish: `users:delegate` (direktor), faqat `users:manage` →
  faqat aktiv IT xodimiga; proxy uchun `crm_demo_grants` cookie.
- Xodim o‘chirilmaydi (`block(id, reason)`); parol maydoni yo‘q. Telegram token hech qayerda
  saqlanmaydi (state → submit → tozalash, `useLayoutEffect` cleanup).
- Testlarda qat’iy `waitForTimeout` o‘rniga shartni kutish (`until`) — mock kechikishi o‘zgaruvchan.
- Backend ulash: `docs/API.md` (shartnoma), `services/core/http.ts` (HTTP mijoz, cookie, xato → AppError),
  barcha modullarda `*.api.ts` adapter (`createApiServices()`, `NEXT_PUBLIC_DATA_SOURCE=api`).
  Backend manzili faqat `.env.local` da (`NEXT_PUBLIC_API_URL`, `API_PROXY_TARGET`), loyihada saqlanmaydi.
- Xato kodlari (panel ↔ backend bir xil): 400/422 `validation`, 401 `unauthorized`, 403 `forbidden`,
  404 `not_found`, 409 `conflict`, 429 `too_many_requests`, 502/503/504 `unavailable` (tashqi xizmat —
  masalan Telegram — javob bermadi; backend `TelegramUnavailableError` → `AppError("unavailable")`, 500 emas).
  Yangi kod qo‘shilsa: `services/core/errors.ts`, `http.ts`, `i18n/.../errors.ts`, `docs/API.md` va
  backend `http/errors.ts` + README — hammasi birga.
- 401 — global: `providers/query-provider.tsx` istalgan query/mutatsiyada `unauthorized` bo‘lsa demo
  cookie'larni tozalab `/login?next=<joriy manzil>` ga o‘tkazadi (login sahifasining o‘zida emas).
  Komponentda 401 ni alohida ushlama.
- Har muvaffaqiyatli mutatsiyadan keyin bildirishnomalar qayta so‘raladi; kerak bo‘lmasa (chiqish)
  `meta: { skipNotificationsRefresh: true }`.
- To‘liq tizim sinovi (backend + MongoDB + panel API rejimida): demo kirish tugmalari va
  "Demo ma’lumotlarni tiklash" API rejimida yo‘q — testda login formasi; baza kontekstlar orasida
  saqlanadi — har to‘plamdan oldin `npm run db:seed -- --reset`. Telegram bot faqat haqiqiy token bilan ulanadi.
- Demo nusxa: `npm run demo:export` → `src/constants/data.ts` + `demo-data/*.json` (ilova ishlatmaydi).
  Seed o‘zgarsa — qayta eksport qilish.
- Grafiklar: recharts 3.8.0 (aniq versiya, shadcn chart bilan mos). Grafik qilishdan oldin `dataviz`
  skill'ini yukla; ranglarni `validate_palette.js` bilan tekshir (yorug' #ffffff, qorong'i #18181b).
  Monitoring ranglari: CPU #257de0/#338ced, RAM #f47230/#e76624, Disk #00b894/#00a888.
  Legend joriy qiymat bilan + jadval ko'rinishi (yorug' fonda kontrast past — talab).

# Qilingan ishlar — CRM Sotuv paneli (1–10-bosqich)

Faqat frontend (Next.js 16). Backend, API va baza — loyiha egasida. Hozir barcha ma’lumotlar demo
(brauzerda), backend'ga ulash uchun tayyor qatlam bor ([API.md](API.md)).

## 1. Bosqichlar

| № | Bosqich | Nima qilindi | Asosiy joy |
|---|---|---|---|
| 1 | Poydevor | Next.js 16 + TypeScript + Tailwind 4 + shadcn/ui, papka tuzilmasi, yorug‘/qorong‘i mavzu, o‘zbekcha lug‘at tizimi (boshqa tillarga tayyor), telemetriya o‘chirildi | `src/app`, `src/shared`, `src/i18n` |
| 2 | Ma’lumot modellari + service layer | Har modul uchun interfeys (`*.service.ts`) va demo amalga oshirish (`*.mock.ts`), MongoDB'ga mos modellar (`_id`, ISO sanalar), demo baza generatori, xato turlari (`AppError`) | `src/modules/*/api`, `src/services` |
| 3 | Auth + RBAC | Kirish sahifasi, 3 rol, ruxsatlar jadvali, 5 qavatli himoya (proxy → sessiya → sahifa → tugma → service), open-redirect himoyasi | `src/config/rbac.ts`, `routes.ts`, `src/proxy.ts` |
| 4 | Layout + dizayn tizimi | Yon menyu, breadcrumb, Ctrl+K qidiruv, bildirishnomalar, umumiy komponentlar (jadval, karta, holat belgisi, bo‘sh/xato holatlari, tasdiqlash oynasi) | `src/app/(panel)/_components`, `src/shared/components` |
| 5 | Markazlar moduli | Ro‘yxat (qidiruv, filtrlar, saralash, URL'da holat, CSV), markaz sahifasi (umumiy / texnik / tarix), qo‘shish, tahrirlash, muddatni uzaytirish, noaktiv qilish (sabab majburiy, o‘chirish yo‘q) | `src/modules/centers` |
| 6 | IT moduli | Infratuzilma umumiy ko‘rinishi, serverlar (CPU/RAM/Disk monitoring grafigi + jadval), domen va SSL muddatlari, IT vazifalari doskasi | `src/modules/infrastructure` |
| 7 | Sotuv moduli | Lidlar doskasi (sichqoncha, barmoq va klaviatura bilan sudrash, pastda "Sotildi/Rad etildi" zonalari), ro‘yxat, lid sahifasi (keyingi qadam, faoliyat tarixi), "Sotildi" → markaz + IT vazifasi, menejer bosh sahifasi | `src/modules/sales` |
| 8 | Direktor moduli | G‘azna: kirim/chiqim (bekor qilish — sabab bilan, o‘chirish yo‘q), 12 oylik grafik, toifalar, oylik hisobot + CSV; direktor bosh sahifasi (diqqat talab qiladigan markazlar, menejerlar natijalari) | `src/modules/finance`, `dashboard` |
| 9 | Xodimlar + sozlamalar | Xodimlar (qo‘shish, rol, bloklash — o‘chirish yo‘q, parolsiz), huquqni IT xodimiga topshirish (direktor tasdig‘i bilan), o‘zgarishlar tarixi; Telegram bot (token saqlanmaydi), chatlar va xabar turlari, demo bazani tiklash | `src/modules/users`, `src/modules/settings` |
| 10 | Sayqal + hujjatlar | API shartnomasi, HTTP mijoz va namuna adapterlar, demo ma’lumotlar nusxasi (`data.ts` + JSON), kirish imkoniyatlari tekshiruvi, keraksiz kodni tozalash, README | `docs/`, `demo-data/`, `src/constants/data.ts` |

## 2. Sahifalar va kim ko‘radi

| Sahifa | Direktor | IT | Sotuv | Nima bor |
|---|---|---|---|---|
| `/dashboard` | ✅ | ✅ | ✅ | Har bir rolga o‘z bosh sahifasi |
| `/centers` | ✅ hammasi | ✅ hammasi | ✅ o‘zinikini | Ro‘yxat, filtr, CSV |
| `/centers/[id]` | ✅ | ✅ (+ texnik tahrir) | ✅ o‘ziniki | Umumiy, texnik, tarix; uzaytirish, noaktiv qilish |
| `/centers/new`, `/centers/[id]/edit` | — | — | ✅ | Qo‘shish / tahrirlash |
| `/infrastructure/*` | — | ✅ | — | Serverlar, monitoring, domen/SSL, vazifalar |
| `/sales`, `/sales/leads/*` | ✅ faqat ko‘rish | — | ✅ o‘zinikini | Doska, ro‘yxat, lid sahifasi |
| `/finance` | ✅ | — | — | Umumiy, kirim-chiqimlar, hisobotlar |
| `/users` | ✅ | huquq topshirilsa | — | Xodimlar, huquq, tarix |
| `/settings` | — | ✅ | — | Telegram, texnik ma’lumot |

## 3. Backend uchun tayyor

| Nima | Qayerda | Izoh |
|---|---|---|
| API shartnomasi | `docs/API.md` | Barcha endpoint'lar, ruxsatlar, xato formati, ma’lumot darajasidagi qoidalar |
| Service interfeyslari | `src/modules/*/api/*.service.ts` | Panel faqat shular orqali ishlaydi |
| HTTP mijoz | `src/services/core/http.ts` | Cookie bilan, HTTP xato → `AppError`, `from`/`to` parametrlari |
| Namuna adapterlar | `auth.api.ts`, `centers.api.ts` | Qolgan modullar xuddi shunday yoziladi |
| Bosqichma-bosqich ulash | `src/services/index.ts` | Ulanmagan modul tushunarli xato beradi, qolganlari ishlaydi |
| Ruxsatlar jadvali | `src/config/rbac.ts` | Backend aynan shu jadval bo‘yicha tekshirishi kerak |
| Demo ma’lumotlar | `src/constants/data.ts`, `demo-data/*.json` | MongoDB kolleksiyalari bo‘yicha, `mongoimport` uchun |

## 4. Xavfsizlik bo‘yicha qarorlar

| Qaror | Qanday |
|---|---|
| Backend ma’lumoti loyihada yo‘q | API manzili faqat `.env.local` da; demo ma’lumotda haqiqiy IP/domen/telefon yo‘q |
| Parol frontendda yo‘q | Xodim formasida parol maydoni yo‘q, backend beradi |
| Telegram token saqlanmaydi | Faqat yuboriladi; javobda qaytmaydi; sahifadan chiqilganda maydon tozalanadi (testda tekshirilgan) |
| Boshqa menejer ma’lumoti | 403 emas, 404 (borligi ham oshkor bo‘lmaydi) |
| Rolga qarab maydonlar | Ruxsat yo‘q bo‘lsa, `contact` / `business` / `technical` umuman kelmaydi |
| O‘chirish yo‘q | Markaz — noaktiv, kirim/chiqim — bekor qilish, xodim — bloklash (hammasi sabab bilan) |
| CSV | Excel formula hujumidan himoya |

## 5. Sinovlar (oxirgi to‘liq regressiya)

| Daraja | Tekshiruvlar | Natija |
|---|---|---|
| Service (ruxsatlar, qoidalar, hisob-kitob) | 144 | hammasi o‘tdi |
| HTTP mijoz va adapterlar | 20 (yuqoridagi 144 ichida) | hammasi o‘tdi |
| Brauzer (3–9-bosqich ssenariylari) | 311 | hammasi o‘tdi |
| Telefon (390px) | barcha sahifalar | ekranga sig‘adi |
| Kirish imkoniyatlari (a11y) | 3 rol × 24 sahifa | 0 muammo |

## 6. Muhokama uchun ochiq masalalar

| Masala | Hozirgi holat |
|---|---|
| Qolgan API adapterlari | Backend endpoint'laringizga qarab yoziladi (namuna tayyor) |
| Bloklangan menejerning markaz va lidlari | Joyida qoladi; boshqa menejerga o‘tkazish funksiyasi yo‘q |
| Monitoring chegaralari (CPU/RAM %) sozlamasi | Hozir server holati backend'dan keladi, panelda sozlanmaydi |
| Rus tili | Lug‘at tizimi tayyor, tarjima qilinmagan |
| Hisobot formatlari | Hozir CSV; Excel/PDF keyinroq |
| Tariflar va to‘lovlar tarixi | Qaror bo‘yicha hozircha yo‘q (faqat xizmat muddati) |

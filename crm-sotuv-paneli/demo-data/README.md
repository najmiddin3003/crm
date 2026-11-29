# Demo ma’lumotlar (backend uchun)

Bu papkadagi fayllar `npm run demo:export` buyrug‘i bilan yaratiladi — qo‘lda tahrirlamang.
Xuddi shu ma’lumotlar `src/constants/data.ts` da ham bor (`export const data = { … }`, turlari bilan).

Panelning o‘zi bu fayllardan foydalanmaydi: demo rejimda u bazani har safar **bugungi sanaga
nisbatan** yaratadi (`src/services/mock/seed`). Bu nusxa backend uchun:

- MongoDB kolleksiyalari va hujjatlar ko‘rinishi namunasi;
- backend'ni ishlab chiqishda boshlang‘ich (seed) ma’lumot.

## Kolleksiyalar

| Fayl | Kolleksiya | Nima |
|---|---|---|
| `users.json` | `users` | Panel xodimlari (direktor, IT, sotuv). **Parol yo‘q** — backend o‘zi beradi |
| `servers.json` | `servers` | VPS/serverlar: IP (RFC 5737 demo manzillar), xususiyatlar, yuklama |
| `centers.json` | `centers` | O‘quv markazlari: holat, xizmat muddati, mas’ul shaxs, menejer, texnik ma’lumot |
| `center_activities.json` | `center_activities` | Markaz bo‘yicha o‘zgarishlar tarixi |
| `domains.json` | `domains` | Domen va SSL muddatlari, DNS holati |
| `it_tasks.json` | `it_tasks` | IT vazifalari (sozlash, uzaytirish, nosozlik) |
| `leads.json` | `leads` | Sotuv lidlari (bosqichlar: new → contacted → demo → negotiation → won/lost) |
| `lead_activities.json` | `lead_activities` | Lid bo‘yicha qo‘ng‘iroq, uchrashuv, demo, izoh, bosqich o‘zgarishi |
| `transactions.json` | `transactions` | G‘azna: kirim/chiqim (`status: active / cancelled`, o‘chirilmaydi) |
| `staff_activities.json` | `staff_activities` | Xodimlar bo‘yicha o‘zgarishlar (qo‘shish, rol, bloklash, huquq) |
| `settings.json` | `settings` | `staff_access` (huquq kimga topshirilgan) va `telegram` (**tokensiz**) |

## Qoidalar

- `_id` — 24 belgili hex satr (MongoDB ObjectId bilan mos). Bog‘lanishlar ID orqali
  (`managerId`, `serverId`, `centerId`, `leadId`…), nomlar saqlanmaydi — backend javobda
  "populate" qiladi (masalan, `managerName`).
- Sanalar — ISO 8601 (UTC) satrlar: `"2026-11-29T15:54:32.805Z"`.
- Summalar — so‘mda, butun son.
- Demo qiymatlar: IP faqat `192.0.2.x`, `198.51.100.x`, `203.0.113.x`; email va domenlar `.test`;
  telefonlar `+998 00 …`. Haqiqiy ma’lumot yo‘q.

## MongoDB'ga yuklash (namuna)

`<MONGODB_URI>` o‘rniga o‘zingizning ulanish manzilingizni yozing (u bu loyihada saqlanmaydi):

```bash
for file in demo-data/*.json; do
  name=$(basename "$file" .json)
  mongoimport --uri "<MONGODB_URI>" --collection "$name" --jsonArray --drop --file "$file"
done
```

`_id` va sanalar satr ko‘rinishida yuklanadi. Ularni `ObjectId` / `Date` turiga o‘tkazmoqchi
bo‘lsangiz, buni import skriptingizda yoki ilova darajasida qiling.

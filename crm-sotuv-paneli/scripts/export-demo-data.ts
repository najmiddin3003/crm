/**
 * Demo ma’lumotlar nusxasini yaratadi (backend uchun):
 *
 *   npm run demo:export
 *
 * Natija:
 *   - src/constants/data.ts   — `export const data = { users, centers, … }` (TypeScript, turlari bilan)
 *   - demo-data/<kolleksiya>.json — har bir MongoDB kolleksiyasi uchun JSON massiv (mongoimport --jsonArray)
 *
 * Ilova bu fayllardan FOYDALANMAYDI: u demo bazani har safar bugungi sanaga nisbatan yaratadi
 * (src/services/mock/seed). Nusxadagi sanalar eksport qilingan kunga nisbatan — vaqt o‘tishi bilan
 * "muddati tugayapti" kabi holatlar o‘zgaradi; kerak bo‘lsa buyruqni qayta ishga tushiring.
 *
 * Xavfsizlik: parollar va Telegram bot tokeni bu nusxada YO‘Q (ular faqat backend'da bo‘ladi).
 */
import { mkdirSync, writeFileSync } from "node:fs"
import path from "node:path"

import { createDefaultTelegram } from "@/modules/settings/api/settings.mock"
import { MOCK_DB_VERSION } from "@/services/mock/db"
import { createSeed } from "@/services/mock/seed"

const root = process.cwd()
const now = new Date()
const generatedAt = now.toISOString()
const seed = createSeed(now)

/** MongoDB kolleksiyalari (nomlari — backend uchun taklif). */
const collections = {
  users: seed.users,
  servers: seed.servers,
  centers: seed.centers,
  center_activities: seed.centerActivities,
  domains: seed.domains,
  it_tasks: seed.tasks,
  leads: seed.leads,
  lead_activities: seed.leadActivities,
  transactions: seed.transactions,
  staff_activities: seed.staffActivities ?? [],
  /** Yagona hujjatli sozlamalar: xodimlarni boshqarish huquqi va Telegram (tokensiz). */
  settings: [
    { _id: "staff_access", delegatedTo: null, delegatedAt: null, delegatedById: null },
    { _id: "telegram", ...createDefaultTelegram(generatedAt) },
  ],
}

// 1) JSON — har bir kolleksiya alohida fayl
const jsonDir = path.join(root, "demo-data")
mkdirSync(jsonDir, { recursive: true })
for (const [name, rows] of Object.entries(collections)) {
  writeFileSync(path.join(jsonDir, `${name}.json`), `${JSON.stringify(rows, null, 2)}\n`)
}

// 2) TypeScript — bitta `data` obyekti
const counts = Object.entries(collections)
  .map(([name, rows]) => ` *   ${name}: ${rows.length}`)
  .join("\n")
const ts = `/**
 * DEMO MA’LUMOTLAR NUSXASI — avtomatik yaratilgan, qo‘lda tahrirlamang.
 * Qayta yaratish: \`npm run demo:export\` (scripts/export-demo-data.ts).
 *
 * Ilova bu fayldan foydalanmaydi — bu backend uchun namuna: ma’lumot ko‘rinishi va MongoDB'ga
 * boshlang‘ich yuklash (xuddi shu ma’lumotlar demo-data/*.json da ham bor).
 * Sanalar ${generatedAt} ga nisbatan. Parol va Telegram tokeni YO‘Q.
 *
 * Kolleksiyalar:
${counts}
 */
import type { DemoDataSnapshot } from "@/services/mock/snapshot"

export const data: DemoDataSnapshot = ${JSON.stringify({ generatedAt, mockDbVersion: MOCK_DB_VERSION, ...collections }, null, 2)}
`
const constantsDir = path.join(root, "src", "constants")
mkdirSync(constantsDir, { recursive: true })
writeFileSync(path.join(constantsDir, "data.ts"), ts)

console.log(`Demo ma’lumotlar eksport qilindi (${generatedAt}):`)
console.log(counts.replaceAll(" *   ", "  "))
console.log("→ src/constants/data.ts, demo-data/*.json")

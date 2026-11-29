/**
 * `src/constants/data.ts` (demo ma’lumotlar nusxasi) turi — backend uchun kolleksiyalar ko‘rinishi.
 * Yozuv turlari mock bazadagi bilan bir xil (populate qilinmagan: nomlar emas, ID'lar).
 */
import type { TelegramSettings } from "@/modules/settings/types"

import type {
  CenterActivityRecord,
  CenterRecord,
  DomainRecord,
  LeadActivityRecord,
  LeadRecord,
  ServerRecord,
  StaffAccessRecord,
  StaffActivityRecord,
  TaskRecord,
  TransactionRecord,
  UserRecord,
} from "./db"

export interface DemoDataSnapshot {
  generatedAt: string
  mockDbVersion: number
  users: UserRecord[]
  servers: ServerRecord[]
  centers: CenterRecord[]
  center_activities: CenterActivityRecord[]
  domains: DomainRecord[]
  it_tasks: TaskRecord[]
  leads: LeadRecord[]
  lead_activities: LeadActivityRecord[]
  transactions: TransactionRecord[]
  staff_activities: StaffActivityRecord[]
  settings: [StaffAccessRecord & { _id: "staff_access" }, TelegramSettings & { _id: "telegram" }]
}

/**
 * Barcha modellar ro'yxati: seed, indekslar va testlar shu yerdan foydalanadi.
 * Kalit — MongoDB kolleksiyasi nomi (crm-sotuv-paneli/demo-data/<kalit>.json bilan bir xil).
 */
import type { Model } from "mongoose"

import { JobLock } from "../jobs/job-lock.model.ts"
import { LoginAttempt } from "../modules/auth/login-attempt.model.ts"
import { Session } from "../modules/auth/session.model.ts"
import { CenterActivity } from "../modules/centers/center-activity.model.ts"
import { Center } from "../modules/centers/center.model.ts"
import { Transaction } from "../modules/finance/transaction.model.ts"
import { Domain } from "../modules/infrastructure/domain.model.ts"
import { ItTask } from "../modules/infrastructure/it-task.model.ts"
import { ServerMetric } from "../modules/infrastructure/server-metric.model.ts"
import { Server } from "../modules/infrastructure/server.model.ts"
import { NotificationRead } from "../modules/notifications/notification-read.model.ts"
import { LeadActivity } from "../modules/sales/lead-activity.model.ts"
import { Lead } from "../modules/sales/lead.model.ts"
import { TelegramDelivery } from "../modules/settings/telegram-delivery.model.ts"
import { TELEGRAM_SETTINGS_ID, TelegramSettings } from "../modules/settings/telegram-settings.model.ts"
import { STAFF_ACCESS_ID, StaffAccess } from "../modules/users/staff-access.model.ts"
import { StaffActivity } from "../modules/users/staff-activity.model.ts"
import { User } from "../modules/users/user.model.ts"

// Turli sxemali modellar bitta ro'yxatda — umumiy tip sifatida.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyModel = Model<any>

/** Har bir hujjati alohida yozuv bo'lgan kolleksiyalar. */
export const COLLECTION_MODELS = {
  users: User,
  servers: Server,
  centers: Center,
  center_activities: CenterActivity,
  domains: Domain,
  it_tasks: ItTask,
  leads: Lead,
  lead_activities: LeadActivity,
  transactions: Transaction,
  staff_activities: StaffActivity,
} as const satisfies Record<string, AnyModel>

export type CollectionName = keyof typeof COLLECTION_MODELS
export const COLLECTION_NAMES = Object.keys(COLLECTION_MODELS) as CollectionName[]

/** `settings` kolleksiyasi: har bir hujjat — o'z modeli, `_id` — matn kalit. */
export const SETTINGS_MODELS = {
  [STAFF_ACCESS_ID]: StaffAccess,
  [TELEGRAM_SETTINGS_ID]: TelegramSettings,
} as const satisfies Record<string, AnyModel>

/** Ish jarayonida yaratiladigan kolleksiyalar (demo-data'da yo'q, seed `--reset` da tozalaydi). */
export const RUNTIME_MODELS = [
  Session,
  LoginAttempt,
  NotificationRead,
  TelegramDelivery,
  JobLock,
  ServerMetric,
] as const satisfies readonly AnyModel[]

export const ALL_MODELS: readonly AnyModel[] = [
  ...Object.values(COLLECTION_MODELS),
  ...Object.values(SETTINGS_MODELS),
  ...RUNTIME_MODELS,
]

/**
 * Sxemalardagi indekslarni yaratadi (borlarini o'chirmaydi). Production'da avtomatik indeks
 * o'chirilgan — deploydan keyin `npm run db:indexes` bilan ishga tushiriladi.
 */
export async function createAllIndexes(): Promise<void> {
  for (const model of ALL_MODELS) await model.createIndexes()
}

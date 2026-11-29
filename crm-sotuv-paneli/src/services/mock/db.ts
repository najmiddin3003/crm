/**
 * Demo "ma’lumotlar bazasi" — brauzer xotirasida, localStorage'da saqlanadi.
 *
 * Yozuvlar MongoDB kolleksiyalari kabi normallashtirilgan (bog‘lanish — ID orqali).
 * Nomlar (menejer, markaz, server) javob qaytarishda "populate" qilinadi —
 * real backend ham shunday ishlashi kutiladi.
 */
import type { User } from "@/modules/auth/types"
import type { CenterActivity, CenterContact, CenterStatus, CrmStatus, ServicePeriod } from "@/modules/centers/types"
import type { Transaction } from "@/modules/finance/types"
import type { Domain, ItTask, Server } from "@/modules/infrastructure/types"
import type { Lead, LeadActivity } from "@/modules/sales/types"
import type { TelegramSettings } from "@/modules/settings/types"
import type { StaffActivity } from "@/modules/users/types"
import type { BaseEntity, ID, ISODateString } from "@/services/core/types"

import { createSeed } from "./seed"

export type UserRecord = User

export type ServerRecord = Omit<Server, "centerCount">

export interface CenterRecord extends BaseEntity {
  name: string
  city: string
  website: string | null
  status: CenterStatus
  statusReason: string | null
  service: ServicePeriod
  connectedAt: ISODateString
  contact: CenterContact
  managerId: ID
  notes: string | null
  leadId: ID | null
  technical: {
    /** CRM manzili (masalan, crm.markaz.test). Domen holati `domains` kolleksiyasidan olinadi. */
    domain: string | null
    serverId: ID | null
    crmVersion: string | null
    crmStatus: CrmStatus
    responseTimeMs: number | null
    lastCheckedAt: ISODateString | null
  }
}

export type DomainRecord = Omit<Domain, "centerName" | "ssl"> & {
  ssl: { issuer: string; expiresAt: ISODateString }
}

export type TaskRecord = Omit<ItTask, "centerName">
export type LeadRecord = Omit<Lead, "managerName">
export type LeadActivityRecord = Omit<LeadActivity, "authorName">
export type StaffActivityRecord = Omit<StaffActivity, "actorName" | "targetName">

/** Xodimlarni boshqarish huquqi topshirilganmi (null — faqat direktorda). */
export interface StaffAccessRecord {
  delegatedTo: ID | null
  delegatedAt: ISODateString | null
  delegatedById: ID | null
}
export type TransactionRecord = Omit<Transaction, "centerName" | "createdByName" | "cancelledByName">
export type CenterActivityRecord = Omit<CenterActivity, "actorName">

export interface MockDatabase {
  version: number
  seededAt: ISODateString
  users: UserRecord[]
  servers: ServerRecord[]
  centers: CenterRecord[]
  centerActivities: CenterActivityRecord[]
  domains: DomainRecord[]
  tasks: TaskRecord[]
  leads: LeadRecord[]
  leadActivities: LeadActivityRecord[]
  transactions: TransactionRecord[]
  /** Foydalanuvchi bo‘yicha o‘qilgan bildirishnoma ID'lari (eski saqlangan bazada bo‘lmasligi mumkin). */
  notificationReads?: Record<ID, string[]>
  /** 9-bosqich: ixtiyoriy — eski bazada yo‘q bo‘lsa, birinchi murojaatda yaratiladi. */
  staffAccess?: StaffAccessRecord
  staffActivities?: StaffActivityRecord[]
  telegram?: TelegramSettings
}

/** Seed tuzilmasi o‘zgarsa — oshiriladi, eski saqlangan ma’lumot qayta yaratiladi. */
export const MOCK_DB_VERSION = 3
const STORAGE_KEY = "crm-demo-db"

let database: MockDatabase | null = null

function canUseStorage() {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined"
}

function load(): MockDatabase | null {
  if (!canUseStorage()) return null
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as MockDatabase
    return parsed.version === MOCK_DB_VERSION ? parsed : null
  } catch {
    return null
  }
}

function seed(): MockDatabase {
  const now = new Date()
  return { version: MOCK_DB_VERSION, seededAt: now.toISOString(), ...createSeed(now) }
}

export function getDb(): MockDatabase {
  if (!database) {
    database = load() ?? seed()
    saveDb()
  }
  return database
}

/** O‘zgarishlardan keyin chaqiriladi. */
export function saveDb() {
  if (!database || !canUseStorage()) return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(database))
  } catch {
    // Xotira to‘lgan yoki maxfiy rejim — o‘zgarishlar faqat joriy sahifada qoladi.
  }
}

/** Demo ma’lumotlarni boshlang‘ich holatga qaytaradi. */
export function resetDb() {
  database = seed()
  saveDb()
}

// --- "populate" yordamchilari ---

export function findUserName(db: MockDatabase, id: ID | null): string {
  if (!id) return ""
  return db.users.find((user) => user._id === id)?.fullName ?? ""
}

export function findCenterName(db: MockDatabase, id: ID | null): string | null {
  if (!id) return null
  return db.centers.find((center) => center._id === id)?.name ?? null
}

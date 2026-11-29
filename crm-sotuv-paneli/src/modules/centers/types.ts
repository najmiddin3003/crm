import type { BaseEntity, ID, ISODateString, ListParams } from "@/services/core/types"

export type CenterStatus = "active" | "inactive"

/** Xizmat muddati holati (tugash sanasidan hisoblanadi). */
export type ServiceState = "active" | "expiring" | "expired"

/**
 * Markazdagi CRM tizimining ishlash holati.
 * `pending` — markaz sotilgan, lekin IT hali server/domenni sozlamagan.
 */
export type CrmStatus = "online" | "degraded" | "offline" | "maintenance" | "pending"

/** Domen holati (ro‘yxatdan o‘tish muddati va DNS). */
export type DomainHealth = "ok" | "expiring" | "expired" | "dns_error"

export type SslStatus = "valid" | "expiring" | "expired"

export interface ServicePeriod {
  startDate: ISODateString
  endDate: ISODateString
}

export interface CenterContact {
  fullName: string
  phone: string
  email: string | null
}

/** Sotuv ma’lumotlari — `centers:business:view` ruxsati bo‘lsa keladi. */
export interface CenterBusiness {
  managerId: ID
  managerName: string
  notes: string | null
  leadId: ID | null
}

/** Texnik ma’lumotlar — `centers:technical:view` ruxsati bo‘lsa keladi. */
export interface CenterTechnical {
  domain: string | null
  domainStatus: DomainHealth | null
  sslStatus: SslStatus | null
  sslExpiresAt: ISODateString | null
  serverId: ID | null
  serverName: string | null
  serverIp: string | null
  crmVersion: string | null
  crmStatus: CrmStatus
  responseTimeMs: number | null
  lastCheckedAt: ISODateString | null
}

/**
 * O‘quv markazi. Ichki CRM ma’lumotlari (o‘quvchilar, guruhlar, to‘lovlar,
 * o‘qituvchilar) bu yerda YO‘Q va bo‘lmaydi.
 *
 * `contact`, `business` va `technical` — ruxsat bo‘yicha keladigan qismlar: backend
 * ruxsati yo‘q foydalanuvchiga ularni umuman yubormasligi kerak (undefined).
 */
export interface Center extends BaseEntity {
  name: string
  city: string
  website: string | null
  status: CenterStatus
  /** Noaktiv qilinganda yozilgan sabab (aktiv bo‘lsa — null). */
  statusReason: string | null
  service: ServicePeriod
  connectedAt: ISODateString
  /** `centers:contact:view` — direktor, IT, sotuv. */
  contact?: CenterContact
  /** `centers:business:view` — direktor, sotuv. */
  business?: CenterBusiness
  /** `centers:technical:view` — direktor, IT. */
  technical?: CenterTechnical
}

export type CenterSortField = "name" | "city" | "connectedAt" | "serviceEndDate"

export interface CenterListParams extends ListParams<CenterSortField> {
  status?: CenterStatus
  serviceState?: ServiceState
  crmStatus?: CrmStatus
  serverId?: ID
  city?: string
}

/** Sotuv menejeri yangi markaz qo‘shadi. */
export interface CreateCenterInput {
  name: string
  city: string
  website: string | null
  contact: CenterContact
  service: ServicePeriod
  notes: string | null
}

export type UpdateCenterInput = Partial<CreateCenterInput>

/** IT xodimi texnik ma’lumotlarni boshqaradi. */
export interface UpdateCenterTechnicalInput {
  domain?: string | null
  serverId?: ID | null
  crmVersion?: string | null
}

/** Ro‘yxat filtrlari uchun variantlar (backend beradi). */
export interface CenterFilterOptions {
  cities: string[]
  /** Faqat `centers:technical:view` ruxsati bo‘lsa. */
  servers?: { _id: ID; name: string }[]
}

export interface CenterStats {
  total: number
  active: number
  inactive: number
  /** Xizmat muddati 30 kun ichida tugaydiganlar. */
  expiringSoon: number
  expired: number
  /** Faqat texnik ruxsat bo‘lsa: CRM ishlamayotgan markazlar soni. */
  crmDown?: number
}

export type CenterActivityKind =
  | "created"
  | "status_changed"
  | "service_extended"
  | "info_updated"
  | "technical_updated"
  | "server_changed"

/** Markaz faoliyat tarixi. `technical` yozuvlar faqat texnik ruxsat bilan ko‘rinadi. */
export interface CenterActivity extends BaseEntity {
  centerId: ID
  kind: CenterActivityKind
  category: "general" | "technical"
  /** i18n shabloniga qo‘yiladigan qiymatlar, masalan { from: "...", to: "..." }. */
  params: Record<string, string>
  actorId: ID
  actorName: string
}

import type { ServicePeriod } from "@/modules/centers/types"
import type { BaseEntity, ID, ISODateString, ListParams } from "@/services/core/types"

/** Lid bosqichlari, voronka tartibida. */
export const LEAD_STAGES = ["new", "contacted", "demo", "negotiation", "won", "lost"] as const
export type LeadStage = (typeof LEAD_STAGES)[number]

/** Yopilmagan (jarayondagi) bosqichlar. */
export const OPEN_LEAD_STAGES = ["new", "contacted", "demo", "negotiation"] as const satisfies readonly LeadStage[]

export type LeadSource = "telegram" | "instagram" | "website" | "referral" | "call" | "event"

export interface LeadNextAction {
  text: string
  dueAt: ISODateString
}

/** Potensial mijoz — hali ulanmagan o‘quv markazi. */
export interface Lead extends BaseEntity {
  centerName: string
  contactName: string
  phone: string
  city: string
  source: LeadSource
  stage: LeadStage
  stageChangedAt: ISODateString
  managerId: ID
  managerName: string
  /** Kelishilgan summa (so‘m). */
  dealAmount: number | null
  nextAction: LeadNextAction | null
  lostReason: string | null
  /** "Sotildi" bo‘lgach yaratilgan markaz. */
  convertedCenterId: ID | null
  notes: string | null
}

export type LeadSortField = "createdAt" | "stageChangedAt" | "centerName" | "dealAmount" | "nextActionDueAt"

export interface LeadListParams extends ListParams<LeadSortField> {
  stage?: LeadStage
  source?: LeadSource
  /** Faqat direktor uchun (barcha lidlarni ko‘radi). */
  managerId?: ID
  /** Faqat jarayondagi, keyingi qadami shu vaqtgacha bo‘lgan lidlar ("bugungi ishlar"). */
  nextActionBefore?: ISODateString
}

export interface CreateLeadInput {
  centerName: string
  contactName: string
  phone: string
  city: string
  source: LeadSource
  dealAmount: number | null
  nextAction: LeadNextAction | null
  notes: string | null
}

export type UpdateLeadInput = Partial<CreateLeadInput>

/** Lidni "sotildi" qilish — markaz yaratiladi va IT'ga sozlash vazifasi tushadi. */
export interface ConvertLeadInput {
  service: ServicePeriod
  website: string | null
  dealAmount: number | null
}

export type LeadActivityType = "call" | "meeting" | "demo" | "note" | "stage_change"

export interface LeadActivity extends BaseEntity {
  leadId: ID
  type: LeadActivityType
  text: string
  authorId: ID
  authorName: string
}

export interface AddLeadActivityInput {
  type: Exclude<LeadActivityType, "stage_change">
  text: string
}

/** Direktor uchun: har bir sotuv menejerining natijalari. */
export interface ManagerSalesStats {
  managerId: ID
  managerName: string
  openLeads: number
  pipelineValue: number
  wonThisMonth: number
  wonAmountThisMonth: number
  /** Yopilgan lidlar ichida sotilganlar ulushi, foizda. */
  conversionRate: number
  overdueActions: number
}

export interface SalesStats {
  byStage: Record<LeadStage, number>
  /** Jarayondagi lidlar umumiy summasi. */
  pipelineValue: number
  wonThisMonth: number
  wonAmountThisMonth: number
  /** Yopilgan lidlar ichida sotilganlar ulushi, foizda. */
  conversionRate: number
  /** Muddati o‘tgan keyingi qadamlar (sanasi bugundan oldin, Toshkent vaqti). */
  overdueActions: number
}

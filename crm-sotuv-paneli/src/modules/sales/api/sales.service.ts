import type { Center } from "@/modules/centers/types"
import type { ID, Paginated } from "@/services/core/types"

import type {
  AddLeadActivityInput,
  ConvertLeadInput,
  CreateLeadInput,
  Lead,
  LeadActivity,
  LeadListParams,
  LeadStage,
  ManagerSalesStats,
  SalesStats,
  UpdateLeadInput,
} from "../types"

/**
 * Sotuv service shartnomasi: lidlar va ular bo‘yicha faoliyat.
 * Ruxsatlar: o‘qish — `leads:view:all` (direktor) yoki `leads:view:own` (menejer, faqat o‘ziniki);
 * o‘zgartirish — `leads:manage:own`.
 */
export interface SalesService {
  listLeads(params?: LeadListParams): Promise<Paginated<Lead>>
  getLead(id: ID): Promise<Lead>
  getStats(): Promise<SalesStats>
  /** Faqat `leads:view:all` (direktor): menejerlar bo‘yicha natijalar, eng ko‘p sotgani birinchi. */
  getManagerStats(): Promise<ManagerSalesStats[]>
  createLead(input: CreateLeadInput): Promise<Lead>
  updateLead(id: ID, input: UpdateLeadInput): Promise<Lead>
  /** "won" bu yerda emas — `convertLead` orqali. "lost" uchun sabab majburiy. */
  moveStage(id: ID, stage: Exclude<LeadStage, "won">, lostReason?: string): Promise<Lead>
  /** Lid sotildi: markaz yaratiladi va IT'ga sozlash vazifasi qo‘shiladi. */
  convertLead(id: ID, input: ConvertLeadInput): Promise<{ lead: Lead; center: Center }>
  listActivities(leadId: ID): Promise<LeadActivity[]>
  addActivity(leadId: ID, input: AddLeadActivityInput): Promise<LeadActivity>
}

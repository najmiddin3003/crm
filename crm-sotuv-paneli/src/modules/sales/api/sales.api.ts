/**
 * Sotuv — real backend adapteri. Endpoint'lar docs/API.md → "Sotuv".
 */
import type { Center } from "@/modules/centers/types"
import { http, seg } from "@/services/core/http"
import type { Paginated } from "@/services/core/types"

import type { Lead, LeadActivity, ManagerSalesStats, SalesStats } from "../types"
import type { SalesService } from "./sales.service"

export const salesApiService: SalesService = {
  listLeads: (params = {}) => http.get<Paginated<Lead>>("/leads", { ...params }),
  getLead: (id) => http.get<Lead>(`/leads/${seg(id)}`),
  getStats: () => http.get<SalesStats>("/leads/stats"),
  getManagerStats: () => http.get<ManagerSalesStats[]>("/leads/manager-stats"),
  createLead: (input) => http.post<Lead>("/leads", input),
  updateLead: (id, input) => http.patch<Lead>(`/leads/${seg(id)}`, input),
  moveStage: (id, stage, lostReason) => http.post<Lead>(`/leads/${seg(id)}/stage`, { stage, lostReason }),
  convertLead: (id, input) => http.post<{ lead: Lead; center: Center }>(`/leads/${seg(id)}/convert`, input),
  listActivities: (leadId) => http.get<LeadActivity[]>(`/leads/${seg(leadId)}/activities`),
  addActivity: (leadId, input) => http.post<LeadActivity>(`/leads/${seg(leadId)}/activities`, input),
}

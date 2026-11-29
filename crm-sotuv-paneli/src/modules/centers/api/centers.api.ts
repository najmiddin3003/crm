/**
 * Markazlar — real backend adapteri (namuna). Endpoint'lar docs/API.md → "Markazlar".
 * Boshqa modullar ham xuddi shunday yoziladi: har bir service metodi — bitta HTTP so‘rov.
 */
import { http, seg } from "@/services/core/http"
import type { Paginated } from "@/services/core/types"

import type { Center, CenterActivity, CenterFilterOptions, CenterStats } from "../types"
import type { CentersService } from "./centers.service"

export const centersApiService: CentersService = {
  list: (params = {}) => http.get<Paginated<Center>>("/centers", { ...params }),
  getById: (id) => http.get<Center>(`/centers/${seg(id)}`),
  getStats: () => http.get<CenterStats>("/centers/stats"),
  getFilterOptions: () => http.get<CenterFilterOptions>("/centers/filter-options"),
  getActivity: (id) => http.get<CenterActivity[]>(`/centers/${seg(id)}/activity`),
  create: (input) => http.post<Center>("/centers", input),
  update: (id, input) => http.patch<Center>(`/centers/${seg(id)}`, input),
  updateService: (id, service) => http.put<Center>(`/centers/${seg(id)}/service`, service),
  updateTechnical: (id, input) => http.patch<Center>(`/centers/${seg(id)}/technical`, input),
  setStatus: (id, status, reason) => http.post<Center>(`/centers/${seg(id)}/status`, { status, reason }),
}

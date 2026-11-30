/**
 * IT bo‘limi — real backend adapteri. Endpoint'lar docs/API.md → "Infratuzilma".
 */
import { http, seg } from "@/services/core/http"
import type { Paginated } from "@/services/core/types"

import type { Domain, InfrastructureOverview, ItTask, MetricPoint, Server } from "../types"
import type { InfrastructureService } from "./infrastructure.service"

export const infrastructureApiService: InfrastructureService = {
  getOverview: () => http.get<InfrastructureOverview>("/infrastructure/overview"),

  listServers: (params = {}) => http.get<Paginated<Server>>("/servers", { ...params }),
  getServer: (id) => http.get<Server>(`/servers/${seg(id)}`),
  createServer: (input) => http.post<Server>("/servers", input),
  updateServer: (id, input) => http.patch<Server>(`/servers/${seg(id)}`, input),
  getServerMetrics: (id, range) => http.get<MetricPoint[]>(`/servers/${seg(id)}/metrics`, { range }),

  listDomains: (params = {}) => http.get<Paginated<Domain>>("/domains", { ...params }),
  updateDomain: (id, input) => http.patch<Domain>(`/domains/${seg(id)}`, input),

  listTasks: (params = {}) => http.get<Paginated<ItTask>>("/it-tasks", { ...params }),
  setTaskStatus: (id, status) => http.post<ItTask>(`/it-tasks/${seg(id)}/status`, { status }),
}

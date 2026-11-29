import type { ID, Paginated } from "@/services/core/types"

import type {
  Domain,
  DomainInput,
  DomainListParams,
  InfrastructureOverview,
  ItTask,
  MetricPoint,
  MetricRange,
  Server,
  ServerInput,
  ServerListParams,
  TaskListParams,
  TaskStatus,
} from "../types"

/**
 * IT bo‘limi service shartnomasi: VPS/serverlar, monitoring, domen va SSL, vazifalar.
 * Ruxsatlar: o‘qish — `infrastructure:view`, o‘zgartirish — `infrastructure:manage`.
 */
export interface InfrastructureService {
  getOverview(): Promise<InfrastructureOverview>

  listServers(params?: ServerListParams): Promise<Paginated<Server>>
  getServer(id: ID): Promise<Server>
  createServer(input: ServerInput): Promise<Server>
  updateServer(id: ID, input: Partial<ServerInput>): Promise<Server>
  getServerMetrics(id: ID, range: MetricRange): Promise<MetricPoint[]>

  listDomains(params?: DomainListParams): Promise<Paginated<Domain>>
  updateDomain(id: ID, input: DomainInput): Promise<Domain>

  listTasks(params?: TaskListParams): Promise<Paginated<ItTask>>
  setTaskStatus(id: ID, status: TaskStatus): Promise<ItTask>
}

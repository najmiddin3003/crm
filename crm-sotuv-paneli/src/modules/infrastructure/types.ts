import type { SslStatus } from "@/modules/centers/types"
import type { BaseEntity, ID, ISODateString, ListParams } from "@/services/core/types"

export type ServerStatus = "online" | "warning" | "offline" | "maintenance"

export interface ServerSpecs {
  cpuCores: number
  ramGb: number
  diskGb: number
}

/** Resurs yuklamasi, foizda (0–100). */
export interface ResourceUsage {
  cpu: number
  ram: number
  disk: number
}

/** VPS / server. Faqat IT xodimi ko‘radi. */
export interface Server extends BaseEntity {
  name: string
  provider: string
  location: string
  ipAddress: string
  os: string
  specs: ServerSpecs
  status: ServerStatus
  usage: ResourceUsage
  uptimeSeconds: number
  /** Shu serverda joylashgan markazlar soni. */
  centerCount: number
  lastCheckedAt: ISODateString
  notes: string | null
}

export type ServerSortField = "name" | "status" | "cpu" | "ram" | "centerCount"

export interface ServerListParams extends ListParams<ServerSortField> {
  status?: ServerStatus
  provider?: string
}

export interface ServerInput {
  name: string
  provider: string
  location: string
  ipAddress: string
  os: string
  specs: ServerSpecs
  notes: string | null
}

export interface MetricPoint {
  timestamp: ISODateString
  cpu: number
  ram: number
  disk: number
}

export type MetricRange = "1h" | "24h" | "7d"

export type DnsStatus = "ok" | "error" | "pending"

export interface DomainSsl {
  issuer: string
  expiresAt: ISODateString
  status: SslStatus
}

export interface Domain extends BaseEntity {
  name: string
  centerId: ID | null
  centerName: string | null
  registrar: string
  registeredAt: ISODateString
  expiresAt: ISODateString
  autoRenew: boolean
  dnsStatus: DnsStatus
  ssl: DomainSsl
}

export type DomainSortField = "name" | "expiresAt" | "sslExpiresAt"

export interface DomainListParams extends ListParams<DomainSortField> {
  dnsStatus?: DnsStatus
  sslStatus?: SslStatus
  /** Shuncha kun ichida domen yoki SSL muddati tugaydiganlar. */
  expiringWithinDays?: number
}

export interface DomainInput {
  autoRenew?: boolean
  registrar?: string
  expiresAt?: ISODateString
}

export type TaskStatus = "todo" | "in_progress" | "done"
export type TaskType = "setup" | "renewal" | "incident"

/** IT vazifasi. Lid "sotildi" bo‘lganda avtomatik "setup" vazifasi yaratiladi. */
export interface ItTask extends BaseEntity {
  type: TaskType
  title: string
  centerId: ID | null
  centerName: string | null
  status: TaskStatus
  dueDate: ISODateString | null
}

export interface TaskListParams extends ListParams<"dueDate" | "createdAt"> {
  status?: TaskStatus
  type?: TaskType
}

export interface InfrastructureOverview {
  servers: Record<ServerStatus, number>
  averageUsage: ResourceUsage
  domainsExpiringSoon: number
  sslExpiringSoon: number
  dnsErrors: number
  openTasks: number
}

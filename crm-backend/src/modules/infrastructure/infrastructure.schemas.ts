/**
 * IT moduli — kiruvchi ma'lumot tekshiruvi. Qoidalar panel formasi bilan bir xil
 * (crm-sotuv-paneli/src/modules/infrastructure/schemas.ts). Sxemada yo'q maydonlar tashlanadi
 * (masalan, serverning `status`, `usage` — ularni monitoring yozadi, forma emas).
 */
import { z } from "zod"

import { listQuerySchema, optionalQuery } from "../../http/list-query.ts"
import { DNS_STATUSES, SERVER_STATUSES, TASK_STATUSES, TASK_TYPES } from "./constants.ts"

const SERVER_NAME = /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/
const IPV4 = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/

const text = (max: number) => z.string().trim().min(1).max(max)
const int = (min: number, max: number) => z.number().int().min(min).max(max)

const specsShape = z.object({
  cpuCores: int(1, 256),
  ramGb: int(1, 4096),
  diskGb: int(10, 100_000),
})

/**
 * Resurslar bitta maydon sifatida tekshiriladi: panel formasi `specs` xatosini kutadi
 * (`specs.cpuCores` emas).
 */
const specsSchema = z.unknown().transform((value, ctx) => {
  const result = specsShape.safeParse(value)
  if (result.success) return result.data
  ctx.addIssue({ code: "custom", params: { code: value === undefined || value === null ? "required" : "invalid" } })
  return z.NEVER
})

export const serverInputSchema = z.object({
  name: z.string().trim().toLowerCase().regex(SERVER_NAME),
  provider: text(40),
  location: text(40),
  ipAddress: z.string().trim().regex(IPV4),
  os: text(60),
  specs: specsSchema,
  notes: z
    .string()
    .trim()
    .max(300)
    .nullish()
    .transform((value) => (value === undefined ? undefined : value || null)),
})
export type ServerInput = z.output<typeof serverInputSchema>

export const serverUpdateSchema = serverInputSchema.partial()
export type ServerUpdateInput = z.output<typeof serverUpdateSchema>

export const SERVER_SORT_FIELDS = ["name", "status", "cpu", "ram", "centerCount"] as const

export const serverListQuerySchema = listQuerySchema(SERVER_SORT_FIELDS).extend({
  status: optionalQuery(z.enum(SERVER_STATUSES)),
  provider: optionalQuery(z.string().trim().max(64)),
})
export type ServerListQuery = z.output<typeof serverListQuerySchema>

export const METRIC_RANGES = ["1h", "24h", "7d"] as const
export type MetricRange = (typeof METRIC_RANGES)[number]
export const metricsQuerySchema = z.object({ range: z.enum(METRIC_RANGES) })

export const DOMAIN_SORT_FIELDS = ["name", "expiresAt", "sslExpiresAt"] as const

export const domainListQuerySchema = listQuerySchema(DOMAIN_SORT_FIELDS).extend({
  dnsStatus: optionalQuery(z.enum(DNS_STATUSES)),
  sslStatus: optionalQuery(z.enum(["valid", "expiring", "expired"])),
  expiringWithinDays: optionalQuery(z.coerce.number().int().min(0).max(3650)),
})
export type DomainListQuery = z.output<typeof domainListQuerySchema>

export const domainUpdateSchema = z.object({
  autoRenew: z.boolean().optional(),
  registrar: text(64).optional(),
  expiresAt: z.iso
    .datetime({ offset: true })
    .transform((value) => new Date(value))
    .optional(),
})
export type DomainUpdateInput = z.output<typeof domainUpdateSchema>

export const TASK_SORT_FIELDS = ["dueDate", "createdAt"] as const

export const taskListQuerySchema = listQuerySchema(TASK_SORT_FIELDS).extend({
  status: optionalQuery(z.enum(TASK_STATUSES)),
  type: optionalQuery(z.enum(TASK_TYPES)),
})
export type TaskListQuery = z.output<typeof taskListQuerySchema>

export const taskStatusSchema = z.object({ status: z.enum(TASK_STATUSES) })

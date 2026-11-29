import type { Translator } from "@/i18n"
import { services } from "@/services"
import { downloadCsv } from "@/shared/lib/csv"
import { dateKey, formatDate, formatDateTime } from "@/shared/lib/datetime"

import type { Center, CenterListParams } from "../types"
import { getServiceState } from "./service-state"

/**
 * Joriy filtrlar bo‘yicha BARCHA sahifalarni service orqali yig‘ib, CSV qiladi.
 * Ustunlar ruxsatga qarab: ma’lumot service'dan kelmasa (masalan, sotuvda IP) — ustun ham yo‘q.
 * Katta hajm uchun keyinchalik backend'da alohida eksport endpoint qilish mumkin.
 */
export async function exportCentersCsv(params: CenterListParams, t: Translator): Promise<number> {
  const items: Center[] = []
  let page = 1
  let totalPages = 1
  do {
    const result = await services.centers.list({ ...params, page, pageSize: 100 })
    items.push(...result.items)
    totalPages = result.totalPages
    page += 1
  } while (page <= totalPages)

  const hasContact = items.some((c) => c.contact)
  const hasBusiness = items.some((c) => c.business)
  const hasTechnical = items.some((c) => c.technical)
  const enumText = (key: string) => t(key as Parameters<Translator>[0])
  // Telefon "+" bilan boshlanadi — Excel uni formula deb o‘ylamasligi uchun "+" olib tashlanadi.
  const phone = (value: string | undefined) => value?.replace(/^\+/, "") ?? ""

  const header = [
    t("centers.columns.name"),
    t("centers.columns.city"),
    t("centers.columns.status"),
    t("centers.status.reason"),
    t("centers.detail.fields.startDate"),
    t("centers.detail.fields.endDate"),
    t("centers.columns.service"),
    t("centers.columns.connectedAt"),
    t("centers.detail.fields.website"),
    ...(hasContact ? [t("centers.detail.sections.contact"), t("centers.detail.fields.phone"), t("centers.detail.fields.email")] : []),
    ...(hasBusiness ? [t("centers.detail.fields.manager"), t("centers.detail.fields.notes")] : []),
    ...(hasTechnical
      ? [
          t("centers.detail.fields.domain"),
          t("centers.detail.fields.domainStatus"),
          t("centers.detail.fields.ssl"),
          t("centers.detail.fields.serverName"),
          t("centers.detail.fields.ip"),
          t("centers.detail.fields.crmVersion"),
          t("centers.columns.crm"),
          t("centers.detail.fields.lastChecked"),
        ]
      : []),
  ]

  const rows = items.map((c) => [
    c.name,
    c.city,
    enumText(`enums.centerStatus.${c.status}`),
    c.statusReason ?? "",
    formatDate(c.service.startDate, "short"),
    formatDate(c.service.endDate, "short"),
    enumText(`enums.serviceState.${getServiceState(c.service.endDate)}`),
    formatDate(c.connectedAt, "short"),
    c.website ?? "",
    ...(hasContact ? [c.contact?.fullName ?? "", phone(c.contact?.phone), c.contact?.email ?? ""] : []),
    ...(hasBusiness ? [c.business?.managerName ?? "", c.business?.notes ?? ""] : []),
    ...(hasTechnical
      ? [
          c.technical?.domain ?? "",
          c.technical?.domainStatus ? enumText(`enums.domainHealth.${c.technical.domainStatus}`) : "",
          c.technical?.sslExpiresAt ? formatDate(c.technical.sslExpiresAt, "short") : "",
          c.technical?.serverName ?? "",
          c.technical?.serverIp ?? "",
          c.technical?.crmVersion ?? "",
          c.technical ? enumText(`enums.crmStatus.${c.technical.crmStatus}`) : "",
          c.technical?.lastCheckedAt ? formatDateTime(c.technical.lastCheckedAt) : "",
        ]
      : []),
  ])

  downloadCsv(`${t("centers.export.fileName")}-${dateKey(new Date())}`, [header, ...rows])
  return items.length
}

/**
 * Domenlar: DNS yozuvi bormi va SSL sertifikat qachon tugaydi (443-portdan o'qiladi).
 * Domenning ro'yxatdan o'tish muddati (`expiresAt`) tashqi WHOIS xizmatisiz aniqlanmaydi —
 * uni IT xodimi panelda kiritadi.
 *
 * Aniqlab bo'lmagan natija (`null`) bazadagi qiymatni o'zgartirmaydi; o'zgarish bo'lmasa yozilmaydi.
 */
import { forEachLimit } from "../../lib/concurrency.ts"
import { Domain } from "../infrastructure/domain.model.ts"
import type { Probes } from "./probes.ts"

const CONCURRENCY = 5

export async function checkDomains(probes: Probes, now = new Date()): Promise<{ checked: number; changed: number }> {
  const domains = await Domain.find({}, { name: 1, dnsStatus: 1, ssl: 1 }).lean()
  let changed = 0
  await forEachLimit(domains, CONCURRENCY, async (domain) => {
    const [dns, tls] = await Promise.all([probes.dns(domain.name), probes.tls(domain.name)])
    const set: Record<string, unknown> = {}
    if (dns && dns !== domain.dnsStatus) {
      set.dnsStatus = dns
      set.dnsChangedAt = now
    }
    if (tls && (tls.validTo.getTime() !== domain.ssl.expiresAt.getTime() || tls.issuer !== domain.ssl.issuer)) {
      set["ssl.expiresAt"] = tls.validTo
      set["ssl.issuer"] = tls.issuer
    }
    if (Object.keys(set).length === 0) return
    changed += 1
    await Domain.updateOne({ _id: domain._id }, { $set: set })
  })
  return { checked: domains.length, changed }
}

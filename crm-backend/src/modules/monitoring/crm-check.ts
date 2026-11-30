/**
 * CRM ishlayaptimi: har bir aktiv markazning CRM manziliga (`technical.domain`) HTTPS so'rov.
 * Hali sozlanmagan (`pending`) va texnik ishdagi (`maintenance`) markazlar tekshirilmaydi.
 *
 * - javob yo'q yoki 5xx → `offline`
 * - javob sekin (3 soniyadan ko'p) → `degraded`
 * - boshqa javob (2xx/3xx/4xx — masalan, login sahifasiga yo'naltirish) → `online`
 */
import { forEachLimit } from "../../lib/concurrency.ts"
import type { CrmStatus } from "../centers/constants.ts"
import { Center } from "../centers/center.model.ts"
import type { HttpProbeResult, Probes } from "./probes.ts"

export const CRM_SLOW_MS = 3_000
const CONCURRENCY = 5

export function crmStatusFromProbe(result: HttpProbeResult | null): CrmStatus {
  if (!result || result.status >= 500) return "offline"
  return result.ms > CRM_SLOW_MS ? "degraded" : "online"
}

export async function checkCrms(probes: Probes, now = new Date()): Promise<{ checked: number; changed: number }> {
  const centers = await Center.find(
    { status: "active", "technical.domain": { $ne: null }, "technical.crmStatus": { $nin: ["pending", "maintenance"] } },
    { technical: 1 }
  ).lean()
  let changed = 0
  await forEachLimit(centers, CONCURRENCY, async (center) => {
    const result = await probes.http(`https://${center.technical.domain}/`)
    const status = crmStatusFromProbe(result)
    const set: Record<string, unknown> = {
      "technical.crmStatus": status,
      "technical.responseTimeMs": status === "offline" ? null : result!.ms,
      "technical.lastCheckedAt": now,
    }
    if (status !== center.technical.crmStatus) {
      set["technical.statusChangedAt"] = now
      changed += 1
    }
    // Holatni texnik ish uchun qo'lda o'zgartirgan bo'lsa (shu orada) — ustidan yozilmaydi.
    await Center.updateOne(
      { _id: center._id, "technical.crmStatus": { $nin: ["pending", "maintenance"] } },
      { $set: set },
      { timestamps: false }
    )
  })
  return { checked: centers.length, changed }
}

/**
 * Domen va SSL holati — muddatdan hisoblanadi, saqlanmaydi.
 * Panel bilan bir xil (crm-sotuv-paneli/src/modules/infrastructure/lib/expiry.ts).
 */
import type { DnsStatus } from "./constants.ts"

export type SslStatus = "valid" | "expiring" | "expired"
export type DomainHealth = "ok" | "expiring" | "expired" | "dns_error"

/** Domen muddati shuncha kun yoki undan kam qolsa — ogohlantirish. */
export const DOMAIN_EXPIRING_DAYS = 30
/** SSL (Let's Encrypt — 90 kunlik) uchun ogohlantirish chegarasi. */
export const SSL_EXPIRING_DAYS = 14

const DAY_MS = 24 * 60 * 60 * 1000

const daysLeft = (date: Date, now: Date) => (date.getTime() - now.getTime()) / DAY_MS

export function getSslStatus(expiresAt: Date, now = new Date()): SslStatus {
  const left = daysLeft(expiresAt, now)
  if (left < 0) return "expired"
  if (left <= SSL_EXPIRING_DAYS) return "expiring"
  return "valid"
}

export function getDomainHealth(domain: { dnsStatus: DnsStatus; expiresAt: Date }, now = new Date()): DomainHealth {
  const left = daysLeft(domain.expiresAt, now)
  if (left < 0) return "expired"
  if (domain.dnsStatus === "error") return "dns_error"
  if (left <= DOMAIN_EXPIRING_DAYS) return "expiring"
  return "ok"
}

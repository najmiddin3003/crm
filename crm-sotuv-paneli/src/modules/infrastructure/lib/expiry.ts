import type { DomainHealth, SslStatus } from "@/modules/centers/types"

import type { DnsStatus } from "../types"

/** Domen muddati shuncha kun yoki undan kam qolsa — ogohlantirish. */
export const DOMAIN_EXPIRING_DAYS = 30
/** SSL sertifikat (Let’s Encrypt 90 kunlik) uchun ogohlantirish chegarasi. */
export const SSL_EXPIRING_DAYS = 14

const DAY_MS = 24 * 60 * 60 * 1000

function daysLeft(iso: string, now: Date) {
  return (new Date(iso).getTime() - now.getTime()) / DAY_MS
}

export function getSslStatus(expiresAt: string, now: Date = new Date()): SslStatus {
  const left = daysLeft(expiresAt, now)
  if (left < 0) return "expired"
  if (left <= SSL_EXPIRING_DAYS) return "expiring"
  return "valid"
}

export function getDomainHealth(
  domain: { dnsStatus: DnsStatus; expiresAt: string },
  now: Date = new Date()
): DomainHealth {
  const left = daysLeft(domain.expiresAt, now)
  if (left < 0) return "expired"
  if (domain.dnsStatus === "error") return "dns_error"
  if (left <= DOMAIN_EXPIRING_DAYS) return "expiring"
  return "ok"
}

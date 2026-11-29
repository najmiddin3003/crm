"use client"

import type { ReactNode } from "react"

import type { Permission } from "@/config/rbac"

import { useSession } from "./session-gate"

type CanProps = {
  children: ReactNode
  /** Ruxsat bo‘lmaganda ko‘rsatiladigan narsa (standart — hech narsa). */
  fallback?: ReactNode
} & ({ permission: Permission; anyOf?: never } | { anyOf: readonly Permission[]; permission?: never })

/**
 * Rolga qarab ko‘rsatish (role-based rendering):
 *
 * ```tsx
 * <Can permission="centers:create"><Button>Markaz qo‘shish</Button></Can>
 * <Can anyOf={["leads:view:all", "leads:view:own"]}>...</Can>
 * ```
 *
 * Eslatma: bu faqat interfeysni yashiradi. Ma’lumotning o‘zi ruxsatsiz foydalanuvchiga
 * backend (hozir — mock service) tomonidan umuman yuborilmaydi.
 */
export function Can({ children, fallback = null, ...rule }: CanProps) {
  const allowed = usePermission(rule.permission ?? rule.anyOf!)
  return allowed ? children : fallback
}

/** Bitta ruxsat yoki ro‘yxatdan kamida bittasi bormi. */
export function usePermission(permission: Permission | readonly Permission[]): boolean {
  const { can, canAny } = useSession()
  return typeof permission === "string" ? can(permission) : canAny(permission)
}

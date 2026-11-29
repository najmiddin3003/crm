"use client"

import { usePathname } from "next/navigation"
import type { ReactNode } from "react"

import { canAccessPath } from "@/config/routes"
import { ForbiddenView } from "@/shared/components/forbidden-view"

import { useSession } from "./session-gate"

/**
 * Sahifa darajasidagi ruxsat tekshiruvi (client).
 * Proxy allaqachon tekshirgan bo‘lsa ham, client navigatsiya va kesh holatlari uchun
 * ikkinchi qatlam himoya — ruxsat bo‘lmasa sahifa kontenti render qilinmaydi.
 */
export function RouteGuard({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const { user } = useSession()
  if (!canAccessPath(user.permissions, pathname)) return <ForbiddenView />
  return children
}

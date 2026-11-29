"use client"

import { useQuery } from "@tanstack/react-query"
import { usePathname, useRouter } from "next/navigation"
import { createContext, use, useContext, useEffect, useMemo, type ReactNode } from "react"
import { browser } from "react-dom"

import type { Permission } from "@/config/rbac"
import { ROUTES } from "@/config/routes"
import { services } from "@/services"
import { PanelLoading } from "@/shared/components/panel-loading"

import { authKeys } from "../hooks/use-auth"
import type { SessionUser } from "../types"

export interface SessionValue {
  user: SessionUser
  can: (permission: Permission) => boolean
  canAny: (permissions: readonly Permission[]) => boolean
}

const SessionContext = createContext<SessionValue | null>(null)

/**
 * Panel sahifalarini o‘raydi: sessiyani aniqlaydi va `useSession()` ni ta’minlaydi.
 * Sessiya bo‘lmasa — login sahifasiga yo‘naltiradi.
 *
 * Demo sessiya faqat brauzerda (cookie + localStorage) mavjud, shuning uchun bu qism
 * serverda prerender qilinmaydi — `<Suspense>` fallback'i (PanelLoading) ko‘rsatiladi.
 */
export function SessionGate({ children }: { children: ReactNode }) {
  use(browser("Demo sessiya brauzerdagi cookie va localStorage’da saqlanadi."))
  const router = useRouter()
  const pathname = usePathname()

  const { data: user, isPending } = useQuery({
    queryKey: authKeys.session(),
    queryFn: () => services.auth.getSession(),
    staleTime: Infinity,
  })

  useEffect(() => {
    if (!isPending && !user) {
      router.replace(`${ROUTES.login}?next=${encodeURIComponent(pathname)}`)
    }
  }, [isPending, user, router, pathname])

  const value = useMemo<SessionValue | null>(
    () =>
      user
        ? {
            user,
            // Sessiyadagi samarali ruxsatlar (rol + topshirilgan huquqlar) — backend javobidan.
            can: (permission) => user.permissions.includes(permission),
            canAny: (permissions) => permissions.some((permission) => user.permissions.includes(permission)),
          }
        : null,
    [user]
  )

  if (!value) return <PanelLoading />
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

export function useSession(): SessionValue {
  const value = useContext(SessionContext)
  if (!value) throw new Error("useSession() faqat <SessionGate> ichida ishlatiladi")
  return value
}

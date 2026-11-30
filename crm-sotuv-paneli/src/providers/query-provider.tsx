"use client"

import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { useState, type ReactNode } from "react"

import { ROUTES } from "@/config/routes"
import { getErrorCode } from "@/services/core/errors"
import { clearSession } from "@/services/mock/session"

/**
 * Sessiya tugagan yoki bekor qilingan (masalan, direktor xodimni blokladi) — har qanday 401 da
 * login sahifasiga, joriy manzil `next` bilan. Login sahifasining o‘zida (noto‘g‘ri parol ham 401)
 * hech narsa qilinmaydi. Eskirgan sessiya cookie'sini backend 401 javobida o‘zi o‘chiradi; panelning
 * rol cookie'lari esa shu yerda tozalanadi — aks holda proxy /login ↔ bosh sahifa aylanib qoladi.
 */
let redirectingToLogin = false
function redirectToLoginOnUnauthorized(error: unknown) {
  if (redirectingToLogin || getErrorCode(error) !== "unauthorized") return
  const { pathname, search } = window.location
  if (pathname === ROUTES.login) return
  redirectingToLogin = true
  clearSession()
  window.location.replace(`${ROUTES.login}?next=${encodeURIComponent(pathname + search)}`)
}

function createQueryClient() {
  const client: QueryClient = new QueryClient({
    queryCache: new QueryCache({ onError: redirectToLoginOnUnauthorized }),
    mutationCache: new MutationCache({
      // Istalgan o‘zgarish (markaz, server, lid...) bildirishnomalarga ta’sir qilishi mumkin —
      // shuning uchun muvaffaqiyatli mutatsiyadan keyin ular qayta so‘raladi. Chiqishda emas:
      // sessiya allaqachon yopilgan, so‘rov faqat 401 qaytaradi (`meta.skipNotificationsRefresh`).
      onSuccess: (_data, _variables, _context, mutation) => {
        if (mutation.meta?.skipNotificationsRefresh === true) return
        return client.invalidateQueries({ queryKey: ["notifications"] })
      },
      onError: redirectToLoginOnUnauthorized,
    }),
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: false,
        // Faqat tarmoq xatosida qayta urinadi; 401/403/404/validation — qayta urinishdan foyda yo‘q.
        retry: (failureCount, error) => getErrorCode(error) === "network" && failureCount < 2,
      },
      mutations: {
        retry: false,
      },
    },
  })
  return client
}

export function QueryProvider({ children }: { children: ReactNode }) {
  const [client] = useState(createQueryClient)
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}

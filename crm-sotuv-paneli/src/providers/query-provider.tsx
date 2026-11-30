"use client"

import { MutationCache, QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { useState, type ReactNode } from "react"

import { getErrorCode } from "@/services/core/errors"

function createQueryClient() {
  const client: QueryClient = new QueryClient({
    mutationCache: new MutationCache({
      // Istalgan o‘zgarish (markaz, server, lid...) bildirishnomalarga ta’sir qilishi mumkin —
      // shuning uchun muvaffaqiyatli mutatsiyadan keyin ular qayta so‘raladi. Chiqishda emas:
      // sessiya allaqachon yopilgan, so‘rov faqat 401 qaytaradi (`meta.skipNotificationsRefresh`).
      onSuccess: (_data, _variables, _context, mutation) => {
        if (mutation.meta?.skipNotificationsRefresh === true) return
        return client.invalidateQueries({ queryKey: ["notifications"] })
      },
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

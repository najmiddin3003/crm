"use client"

import { MutationCache, QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { useState, type ReactNode } from "react"

import { getErrorCode } from "@/services/core/errors"

function createQueryClient() {
  const client: QueryClient = new QueryClient({
    // Istalgan o‘zgarish (markaz, server, lid...) bildirishnomalarga ta’sir qilishi mumkin —
    // shuning uchun har bir muvaffaqiyatli mutatsiyadan keyin ular qayta so‘raladi.
    mutationCache: new MutationCache({
      onSuccess: () => client.invalidateQueries({ queryKey: ["notifications"] }),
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

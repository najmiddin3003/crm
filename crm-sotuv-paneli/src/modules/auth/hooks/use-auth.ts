"use client"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useRouter } from "next/navigation"

import { getHomePath, getSafeNextPath, ROUTES } from "@/config/routes"
import { services } from "@/services"

import type { LoginInput } from "../api/auth.service"

export const authKeys = {
  session: () => ["auth", "session"] as const,
}

export function useLogin() {
  const queryClient = useQueryClient()
  const router = useRouter()
  return useMutation({
    mutationFn: ({ input }: { input: LoginInput; next?: string | null }) => services.auth.login(input),
    onSuccess: (user, { next }) => {
      // Oldingi foydalanuvchining keshdagi ma’lumotlari yangi foydalanuvchiga ko‘rinmasligi uchun.
      queryClient.clear()
      queryClient.setQueryData(authKeys.session(), user)
      router.replace(getSafeNextPath(next) ?? getHomePath())
    },
  })
}

export function useLogout() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => services.auth.logout(),
    // Sessiya yopildi — bildirishnomalarni qayta so‘rash faqat 401 qaytaradi.
    meta: { skipNotificationsRefresh: true },
    onSuccess: () => {
      queryClient.clear()
      // To‘liq qayta yuklash — xotiradagi barcha holat (kesh, forma qiymatlari) tozalanadi.
      window.location.replace(ROUTES.login)
    },
  })
}

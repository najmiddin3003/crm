import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { services } from "@/services"
import type { ID } from "@/services/core/types"

import type { TelegramChatInput, TelegramSettings } from "../types"

export const settingsKeys = {
  all: ["settings"] as const,
  telegram: () => [...settingsKeys.all, "telegram"] as const,
  system: () => [...settingsKeys.all, "system"] as const,
}

export function useTelegramSettings() {
  return useQuery({ queryKey: settingsKeys.telegram(), queryFn: () => services.settings.getTelegram() })
}

export function useSystemInfo() {
  return useQuery({ queryKey: settingsKeys.system(), queryFn: () => services.settings.getSystemInfo() })
}

/** Telegram o‘zgarishlari javobida yangi sozlamalar keladi — kesh darhol yangilanadi. */
function useTelegramMutation<TVariables>(mutationFn: (variables: TVariables) => Promise<TelegramSettings>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn,
    onSuccess: (settings) => queryClient.setQueryData(settingsKeys.telegram(), settings),
  })
}

export function useConnectTelegram() {
  return useTelegramMutation((token: string) => services.settings.connectTelegram(token))
}

export function useDisconnectTelegram() {
  return useTelegramMutation(() => services.settings.disconnectTelegram())
}

export function useAddTelegramChat() {
  return useTelegramMutation((input: TelegramChatInput) => services.settings.addTelegramChat(input))
}

export function useUpdateTelegramChat() {
  return useTelegramMutation(({ id, input }: { id: ID; input: Partial<TelegramChatInput> }) =>
    services.settings.updateTelegramChat(id, input)
  )
}

export function useRemoveTelegramChat() {
  return useTelegramMutation((id: ID) => services.settings.removeTelegramChat(id))
}

export function useSendTelegramTest() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => services.settings.sendTelegramTest(),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: settingsKeys.telegram() }),
  })
}

/** Faqat demo rejimda mavjud. Barcha keshlangan ma’lumotlar qayta yuklanadi. */
export function useResetDemoData() {
  const queryClient = useQueryClient()
  const reset = services.settings.resetDemoData
  return {
    available: !!reset,
    ...useMutation({
      mutationFn: async () => {
        if (!reset) throw new Error("resetDemoData is not available")
        await reset()
      },
      onSuccess: () => queryClient.invalidateQueries(),
    }),
  }
}

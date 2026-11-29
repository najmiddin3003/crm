import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { services } from "@/services"

import type { NotificationList } from "../types"

export const notificationKeys = {
  all: ["notifications"] as const,
}

/** Har daqiqada yangilanadi. Istalgan mutatsiyadan keyin ham avtomatik yangilanadi (QueryProvider). */
export function useNotifications() {
  return useQuery({
    queryKey: notificationKeys.all,
    queryFn: () => services.notifications.list(),
    refetchInterval: 60_000,
  })
}

/** Darhol (optimistik) o‘qilgan deb belgilaydi, keyin service'ga yuboradi. */
function useOptimisticRead() {
  const queryClient = useQueryClient()
  return (predicate: (id: string) => boolean) => {
    queryClient.setQueryData<NotificationList>(notificationKeys.all, (current) => {
      if (!current) return current
      const items = current.items.map((n) => (predicate(n.id) ? { ...n, read: true } : n))
      return { items, unreadCount: items.filter((n) => !n.read).length }
    })
  }
}

export function useMarkNotificationsRead() {
  const markLocally = useOptimisticRead()
  return useMutation({
    mutationFn: (ids: string[]) => services.notifications.markRead(ids),
    onMutate: (ids) => markLocally((id) => ids.includes(id)),
  })
}

export function useMarkAllNotificationsRead() {
  const markLocally = useOptimisticRead()
  return useMutation({
    mutationFn: () => services.notifications.markAllRead(),
    onMutate: () => markLocally(() => true),
  })
}

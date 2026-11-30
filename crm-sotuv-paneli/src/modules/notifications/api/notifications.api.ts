/**
 * Bildirishnomalar — real backend adapteri. Endpoint'lar docs/API.md → "Bildirishnomalar".
 */
import { http } from "@/services/core/http"

import type { NotificationList } from "../types"
import type { NotificationsService } from "./notifications.service"

export const notificationsApiService: NotificationsService = {
  list: () => http.get<NotificationList>("/notifications"),
  markRead: (ids) => http.post<void>("/notifications/read", { ids }),
  markAllRead: () => http.post<void>("/notifications/read-all"),
}

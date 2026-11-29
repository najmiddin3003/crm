import type { NotificationList } from "../types"

/**
 * Bildirishnomalar shartnomasi. Ro‘yxat joriy foydalanuvchining roliga qarab
 * shakllanadi — har kim faqat o‘z ruxsati doirasidagi hodisalarni ko‘radi.
 */
export interface NotificationsService {
  list(): Promise<NotificationList>
  markRead(ids: string[]): Promise<void>
  markAllRead(): Promise<void>
}

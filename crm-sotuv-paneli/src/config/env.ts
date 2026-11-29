/**
 * Ilova sozlamalari (.env orqali).
 *
 * Bu loyihada backend manzillari, kalitlar yoki server ma’lumotlari SAQLANMAYDI.
 * Hozircha barcha ma’lumotlar demo (mock). Real API'ni backend tayyor bo‘lgach
 * loyiha egasi o‘zi ulaydi (2-bosqichdagi service layer orqali).
 */

export type DataSource = "mock" | "api"

function readDataSource(): DataSource {
  const value = process.env.NEXT_PUBLIC_DATA_SOURCE
  return value === "api" ? "api" : "mock"
}

export const env = {
  /** Ma’lumot manbasi: "mock" — demo ma’lumotlar (standart). */
  dataSource: readDataSource(),
  /**
   * Backend API manzili (faqat "api" rejimida). Loyihada saqlanmaydi — `.env.local` da beriladi.
   * Standart: "/api" (masalan, Next.js rewrites yoki bir domendagi backend uchun).
   */
  apiBaseUrl: (process.env.NEXT_PUBLIC_API_URL || "/api").replace(/\/$/, ""),
  /** Sana/vaqtlarni ko‘rsatish uchun vaqt mintaqasi (server va brauzerda bir xil natija uchun). */
  timeZone: "Asia/Tashkent",
} as const

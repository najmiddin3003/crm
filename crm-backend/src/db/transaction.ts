/**
 * Bir nechta yozuv birga yozilishi kerak bo'lsa (markaz + tarix + IT vazifasi) — tranzaksiya:
 * yoki hammasi yoziladi, yoki hech biri. Vaqtinchalik to'qnashuvda drayver `work` ni qayta
 * chaqiradi — shuning uchun uning ichida faqat baza amallari bo'lsin (xabar yuborish va h.k. — keyin).
 * Replica set talab qilinadi (lokal: `npm run db:local`, Atlas — doim).
 */
import mongoose, { type ClientSession } from "mongoose"

export async function withTransaction<T>(work: (session: ClientSession) => Promise<T>): Promise<T> {
  const session = await mongoose.startSession()
  try {
    let result: T | undefined
    await session.withTransaction(async () => {
      result = await work(session)
    })
    return result as T
  } finally {
    await session.endSession()
  }
}

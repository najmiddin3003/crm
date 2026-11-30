/**
 * Login urinishlarini cheklash (parol tanlashdan himoya). Faqat XATO urinishlar sanaladi:
 *   - bitta email'ga — 15 daqiqada 5 ta;
 *   - bitta IP'dan — 15 daqiqada 20 ta (turli email'larni sinab ko'rish).
 * Chegaraga yetsa, oyna tugaguncha to'g'ri parol bilan ham kirib bo'lmaydi (429 + Retry-After).
 * Muvaffaqiyatli kirish shu email hisoblagichini nolga tushiradi.
 *
 * Oyna — qat'iy 15 daqiqalik bo'laklar (hisoblash oddiy va bitta atomik `$inc`).
 */
import { LoginAttempt } from "./login-attempt.model.ts"

export interface LoginLimits {
  windowMs: number
  perEmail: number
  perIp: number
}

export const LOGIN_LIMITS: LoginLimits = { windowMs: 15 * 60_000, perEmail: 5, perIp: 20 }

export function createLoginLimiter(limits: LoginLimits = LOGIN_LIMITS) {
  const window = (now: Date) => {
    const index = Math.floor(now.getTime() / limits.windowMs)
    return { index, endsAt: new Date((index + 1) * limits.windowMs) }
  }
  const emailKey = (email: string, index: number) => `email:${email}:${index}`
  const ipKey = (ip: string, index: number) => `ip:${ip}:${index}`

  return {
    /** Bloklangan bo'lsa — necha soniyadan keyin urinish mumkin; aks holda `null`. */
    async retryAfter(email: string, ip: string, now = new Date()): Promise<number | null> {
      const { index, endsAt } = window(now)
      const keys = { [emailKey(email, index)]: limits.perEmail, [ipKey(ip, index)]: limits.perIp }
      const counters = await LoginAttempt.find({ _id: { $in: Object.keys(keys) } }).lean()
      const blocked = counters.some((counter) => counter.count >= (keys[counter._id] ?? Infinity))
      return blocked ? Math.max(1, Math.ceil((endsAt.getTime() - now.getTime()) / 1000)) : null
    },

    async recordFailure(email: string, ip: string, now = new Date()): Promise<void> {
      const { index, endsAt } = window(now)
      await LoginAttempt.bulkWrite(
        [emailKey(email, index), ipKey(ip, index)].map((_id) => ({
          updateOne: {
            filter: { _id },
            update: { $inc: { count: 1 }, $setOnInsert: { expiresAt: endsAt } },
            upsert: true,
          },
        })),
        { ordered: false }
      )
    },

    async reset(email: string, now = new Date()): Promise<void> {
      await LoginAttempt.deleteOne({ _id: emailKey(email, window(now).index) })
    },
  }
}

export type LoginLimiter = ReturnType<typeof createLoginLimiter>

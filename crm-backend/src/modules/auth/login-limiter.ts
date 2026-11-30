/**
 * Login urinishlarini cheklash (parol tanlashdan himoya). 15 daqiqalik oynada:
 *   - bitta email'ga bitta IP'dan — 5 ta (oddiy holat: kimdir parolni topmoqchi);
 *   - bitta IP'dan — 20 ta (turli email'larni sinab ko'rish);
 *   - bitta email'ga barcha IP'lardan — 50 ta (ko'p manzildan taqsimlangan hujum).
 * Begona odam 5 ta xato bilan direktorni bloklab qo'ya olmaydi — faqat o'zini (o'z IP'sini).
 *
 * Urinish parol tekshirilishidan OLDIN atomik `$inc` bilan band qilinadi: parallel yuborilgan
 * yuzta so'rov ham chegaradan o'tib keta olmaydi. Muvaffaqiyatli kirishda shu urinish hisobdan
 * chiqariladi va email hisoblagichlari nolga tushadi.
 *
 * Oyna — qat'iy 15 daqiqalik bo'laklar (oddiy, bitta yozuv — bitta hisoblagich).
 */
import { LoginAttempt } from "./login-attempt.model.ts"

export interface LoginLimits {
  windowMs: number
  /** Bitta email'ga bitta IP'dan. */
  perAccount: number
  /** Bitta IP'dan (barcha email'lar). */
  perIp: number
  /** Bitta email'ga (barcha IP'lar). */
  perEmail: number
}

export const LOGIN_LIMITS: LoginLimits = { windowMs: 15 * 60_000, perAccount: 5, perIp: 20, perEmail: 50 }

export interface LoginAttemptTicket {
  /** Bloklangan bo'lsa — necha soniyadan keyin urinish mumkin; aks holda `null`. */
  retryAfter: number | null
  /** Kirish muvaffaqiyatli bo'ldi: urinish hisobdan chiqariladi. */
  succeed(): Promise<void>
}

export function createLoginLimiter(limits: LoginLimits = LOGIN_LIMITS) {
  const window = (now: Date) => {
    const index = Math.floor(now.getTime() / limits.windowMs)
    return { index, endsAt: new Date((index + 1) * limits.windowMs) }
  }

  return {
    /** Urinishni band qiladi (parol tekshirilishidan oldin). */
    async attempt(email: string, ip: string, now = new Date()): Promise<LoginAttemptTicket> {
      const { index, endsAt } = window(now)
      const keys = {
        account: `account:${email}:${ip}:${index}`,
        ip: `ip:${ip}:${index}`,
        email: `email:${email}:${index}`,
      }
      const bump = (_id: string) =>
        LoginAttempt.findOneAndUpdate(
          { _id },
          { $inc: { count: 1 }, $setOnInsert: { expiresAt: endsAt } },
          { upsert: true, returnDocument: "after", projection: { count: 1 } }
        ).lean()
      const [account, byIp, byEmail] = await Promise.all([bump(keys.account), bump(keys.ip), bump(keys.email)])
      const blocked =
        (account?.count ?? 0) > limits.perAccount || (byIp?.count ?? 0) > limits.perIp || (byEmail?.count ?? 0) > limits.perEmail

      return {
        retryAfter: blocked ? Math.max(1, Math.ceil((endsAt.getTime() - now.getTime()) / 1000)) : null,
        async succeed() {
          await Promise.all([
            LoginAttempt.deleteMany({ _id: { $in: [keys.account, keys.email] } }),
            LoginAttempt.updateOne({ _id: keys.ip, count: { $gt: 0 } }, { $inc: { count: -1 } }),
          ])
        },
      }
    },
  }
}

export type LoginLimiter = ReturnType<typeof createLoginLimiter>

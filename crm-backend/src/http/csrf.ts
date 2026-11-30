/**
 * CSRF himoyasi (cookie bilan ishlaydigan API uchun). Asosiy himoya — `SameSite=Lax` cookie:
 * boshqa saytdan yuborilgan POST'ga brauzer sessiyani qo'shmaydi. Bu yerda — qo'shimcha qatlam:
 *
 *   - `Sec-Fetch-Site` (barcha zamonaviy brauzerlar yuboradi): o'zgartiruvchi so'rov faqat panelning
 *     o'zidan (`same-origin`) yoki to'g'ridan-to'g'ri (`none`) bo'lishi mumkin. `same-site` ham rad
 *     etiladi — qo'shni subdomen (masalan, buzilgan `blog.markaz.uz`) panel nomidan so'rov yubora olmaydi;
 *   - sarlavha yo'q bo'lsa (eski brauzer) — `Origin` panel manzili (`PANEL_URL`) bilan solishtiriladi.
 *
 * Brauzer bo'lmagan mijozlar (curl, monitoring agenti) bu sarlavhalarni yubormaydi — ular o'tadi:
 * ularda brauzer cookie'si yo'q, demak CSRF xavfi ham yo'q.
 */
import type { RequestHandler } from "express"

import { AppError } from "./errors.ts"

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"])
const ALLOWED_SITES = new Set(["same-origin", "none"])

export function csrfGuard({ panelUrl }: { panelUrl?: string } = {}): RequestHandler {
  const panelOrigin = panelUrl ? new URL(panelUrl).origin : null
  return (req, _res, next) => {
    if (SAFE_METHODS.has(req.method)) return next()
    const site = req.get("sec-fetch-site")
    const origin = req.get("origin")
    const rejected = site ? !ALLOWED_SITES.has(site) : Boolean(origin && panelOrigin && origin !== panelOrigin)
    next(rejected ? new AppError("forbidden", "Boshqa saytdan yuborilgan so'rov rad etildi") : undefined)
  }
}

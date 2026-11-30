/**
 * `Cookie` sarlavhasini o'qish (cookie-parser paketisiz — bizga faqat o'qish kerak).
 * Bir xil nomli cookie bir necha marta kelsa — birinchisi olinadi (brauzer eng aniq yo'lnikini
 * birinchi yuboradi). Noto'g'ri kodlangan qiymat e'tiborsiz qoldiriladi.
 */
import type { Request } from "express"

export function parseCookies(header: string | undefined): Map<string, string> {
  const result = new Map<string, string>()
  if (!header) return result
  for (const part of header.split(";")) {
    const index = part.indexOf("=")
    if (index <= 0) continue
    const name = part.slice(0, index).trim()
    if (!name || result.has(name)) continue
    let value = part.slice(index + 1).trim()
    if (value.startsWith('"') && value.endsWith('"') && value.length >= 2) value = value.slice(1, -1)
    try {
      result.set(name, decodeURIComponent(value))
    } catch {
      // %E0%A4%A kabi buzilgan qiymat — bu cookie yo'q deb hisoblanadi.
    }
  }
  return result
}

export function readCookie(req: Request, name: string): string | undefined {
  return parseCookies(req.headers.cookie).get(name)
}

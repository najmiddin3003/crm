/**
 * Maxfiy qiymatlarni (Telegram bot tokeni) bazada shifrlab saqlash: AES-256-GCM.
 * Kalit — `SETTINGS_ENCRYPTION_KEY` (32 bayt, base64), faqat `.env` da. Kalit almashsa yoki
 * yo'qolsa eski qiymat ochilmaydi — token qayta kiritiladi.
 *
 * Saqlanadigan ko'rinish: "v1.<iv>.<tag>.<shifr>" (base64url).
 */
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto"

const VERSION = "v1"
const IV_BYTES = 12

export function encryptSecret(plain: string, key: Buffer): string {
  const iv = randomBytes(IV_BYTES)
  const cipher = createCipheriv("aes-256-gcm", key, iv)
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()])
  return [VERSION, iv, cipher.getAuthTag(), data].map((part) => (typeof part === "string" ? part : part.toString("base64url"))).join(".")
}

/** Ochib bo'lmasa (boshqa kalit, buzilgan qiymat) — `null`. */
export function decryptSecret(sealed: string, key: Buffer): string | null {
  const [version, iv, tag, data] = sealed.split(".")
  if (version !== VERSION || !iv || !tag || !data) return null
  try {
    const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64url"))
    decipher.setAuthTag(Buffer.from(tag, "base64url"))
    return Buffer.concat([decipher.update(Buffer.from(data, "base64url")), decipher.final()]).toString("utf8")
  } catch {
    return null
  }
}

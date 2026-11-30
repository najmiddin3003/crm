/**
 * Parollar — `node:crypto` scrypt (qo'shimcha paket kerak emas).
 *
 * Saqlash formati: `scrypt$<N>$<r>$<p>$<salt>$<hash>` (salt va hash — base64url). Parametrlar
 * xeshning ichida, shuning uchun keyinroq kuchaytirilsa eski parollar ham tekshirilaveradi.
 * Parametrlar — OWASP tavsiyasi (N=2^15, r=8, p=3: ~32 MB xotira, bitta tekshiruv ~0.1–0.3 s).
 */
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto"

import { createSemaphore } from "../../lib/concurrency.ts"

export interface ScryptParams {
  N: number
  r: number
  p: number
}

export const DEFAULT_SCRYPT_PARAMS: ScryptParams = { N: 2 ** 15, r: 8, p: 3 }

const KEY_LENGTH = 64
const SALT_LENGTH = 16
const PREFIX = "scrypt"

/**
 * Bir vaqtda ko'pi bilan 2 ta xesh: thread pool (standart 4 ta) to'liq band bo'lmaydi — login'ga
 * hujum paytida ham DNS, fayl va boshqa so'rovlar ishlayveradi (login navbatda kutadi).
 */
const limitHashing = createSemaphore(2)

function derive(password: string, salt: Buffer, { N, r, p }: ScryptParams): Promise<Buffer> {
  return limitHashing(
    () =>
      new Promise((resolve, reject) => {
        // maxmem: standart 32 MB N=2^15, r=8 uchun yetmaydi (128·N·r = aynan 32 MB).
        const options = { N, r, p, maxmem: 256 * N * r }
        scrypt(password.normalize("NFKC"), salt, KEY_LENGTH, options, (error, key) => (error ? reject(error) : resolve(key)))
      })
  )
}

interface ParsedHash {
  params: ScryptParams
  salt: Buffer
  hash: Buffer
}

function parse(stored: string): ParsedHash | null {
  const parts = stored.split("$")
  if (parts.length !== 6 || parts[0] !== PREFIX) return null
  const [N, r, p] = parts.slice(1, 4).map(Number) as [number, number, number]
  const valid = [N, r, p].every((value) => Number.isSafeInteger(value) && value > 0)
  // N — 2 ning darajasi; juda katta qiymat (buzilgan yozuv) serverni to'xtatib qo'ymasin.
  if (!valid || (N & (N - 1)) !== 0 || N > 2 ** 20 || r > 32 || p > 16) return null
  const salt = Buffer.from(parts[4]!, "base64url")
  const hash = Buffer.from(parts[5]!, "base64url")
  if (salt.length === 0 || hash.length !== KEY_LENGTH) return null
  return { params: { N, r, p }, salt, hash }
}

export async function hashPassword(password: string, params: ScryptParams = DEFAULT_SCRYPT_PARAMS): Promise<string> {
  const salt = randomBytes(SALT_LENGTH)
  const hash = await derive(password, salt, params)
  return [PREFIX, params.N, params.r, params.p, salt.toString("base64url"), hash.toString("base64url")].join("$")
}

// Hisob topilmasa ham xuddi shuncha vaqt sarflanadi — javob vaqtidan email borligi bilinmaydi.
const DUMMY_SALT = randomBytes(SALT_LENGTH)

/** Parol to'g'rimi. Xesh yo'q yoki buzilgan bo'lsa — `false` (lekin hisoblash baribir bajariladi). */
export async function verifyPassword(password: string, stored: string | null | undefined): Promise<boolean> {
  const parsed = stored ? parse(stored) : null
  if (!parsed) {
    await derive(password, DUMMY_SALT, DEFAULT_SCRYPT_PARAMS)
    return false
  }
  const actual = await derive(password, parsed.salt, parsed.params)
  return timingSafeEqual(actual, parsed.hash)
}

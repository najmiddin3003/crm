/**
 * Real backend uchun HTTP mijoz (NEXT_PUBLIC_DATA_SOURCE=api rejimida).
 *
 * - Manzil: `NEXT_PUBLIC_API_URL` (masalan, "/api" yoki "https://api.kompaniya.uz"). Loyihada
 *   backend manzili saqlanmaydi — `.env.local` da o‘zingiz yozasiz.
 * - Sessiya: httpOnly cookie (`credentials: "include"`), token frontendda saqlanmaydi.
 * - Xatolar HTTP status bo‘yicha `AppError` ga o‘giriladi (docs/API.md → "Xatolar").
 * - So‘rov parametrlari: bo‘sh qiymatlar tashlab yuboriladi, `range: { from, to }` → `from=…&to=…`.
 */
import { env } from "@/config/env"

import { AppError, isAppErrorCode, type AppErrorCode } from "./errors"

type QueryValue = string | number | boolean | null | undefined | { from: string; to: string }
export type Query = Record<string, QueryValue>

const STATUS_CODES: Record<number, AppErrorCode> = {
  400: "validation",
  401: "unauthorized",
  403: "forbidden",
  404: "not_found",
  409: "conflict",
  422: "validation",
  429: "too_many_requests",
  // Backend yoki u murojaat qilgan tashqi xizmat (Telegram) vaqtincha javob bermadi; nginx 502/504.
  502: "unavailable",
  503: "unavailable",
  504: "unavailable",
}

/** Backend xato javobi: `{ code?, message?, fieldErrors? }` (hammasi ixtiyoriy). */
interface ErrorBody {
  code?: string
  message?: string
  fieldErrors?: Record<string, string>
}

export function toQueryString(query: Query = {}): string {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue
    if (typeof value === "object") {
      params.set("from", value.from)
      params.set("to", value.to)
    } else params.set(key, String(value))
  }
  const text = params.toString()
  return text ? `?${text}` : ""
}

export function toAppError(status: number, body: ErrorBody | null): AppError {
  // Panel bilmaydigan kod kelsa — HTTP status bo‘yicha (matn lug‘atda bo‘lishi kerak).
  const code = isAppErrorCode(body?.code) ? body.code : (STATUS_CODES[status] ?? "unknown")
  return new AppError(code, body?.message, body?.fieldErrors)
}

async function request<T>(method: string, path: string, options: { query?: Query; body?: unknown } = {}): Promise<T> {
  const url = `${env.apiBaseUrl}${path}${toQueryString(options.query)}`
  let response: Response
  try {
    response = await fetch(url, {
      method,
      credentials: "include",
      headers: options.body === undefined ? { Accept: "application/json" } : { Accept: "application/json", "Content-Type": "application/json" },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    })
  } catch {
    throw new AppError("network")
  }
  if (response.status === 204) return undefined as T
  const data = (await response.json().catch(() => null)) as unknown
  if (!response.ok) throw toAppError(response.status, data as ErrorBody | null)
  return data as T
}

export const http = {
  get: <T>(path: string, query?: Query) => request<T>("GET", path, { query }),
  post: <T>(path: string, body?: unknown) => request<T>("POST", path, { body: body ?? {} }),
  put: <T>(path: string, body: unknown) => request<T>("PUT", path, { body }),
  patch: <T>(path: string, body: unknown) => request<T>("PATCH", path, { body }),
  delete: <T>(path: string) => request<T>("DELETE", path),
}

/** URL qismi uchun: ID va boshqa qiymatlar xavfsiz kodlanadi. */
export const seg = (value: string) => encodeURIComponent(value)

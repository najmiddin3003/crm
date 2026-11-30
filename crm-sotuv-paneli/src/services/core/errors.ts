/**
 * Service layer xatolari. Real API ulanganda HTTP status kodlari shu kodlarga
 * o‘giriladi: 401 → unauthorized, 403 → forbidden, 404 → not_found,
 * 400/422 → validation, 409 → conflict, 429 → too_many_requests, 502/503/504 → unavailable,
 * tarmoq xatosi → network.
 * Foydalanuvchiga ko‘rsatiladigan matn i18n'dagi `errors.<code>` dan olinadi.
 */
export const APP_ERROR_CODES = [
  "unauthorized",
  "forbidden",
  "not_found",
  "validation",
  "conflict",
  "too_many_requests",
  "unavailable",
  "network",
  "unknown",
] as const

export type AppErrorCode = (typeof APP_ERROR_CODES)[number]

export function isAppErrorCode(value: unknown): value is AppErrorCode {
  return typeof value === "string" && (APP_ERROR_CODES as readonly string[]).includes(value)
}

export class AppError extends Error {
  readonly code: AppErrorCode
  /** Maydon bo‘yicha xatolar (validation uchun): { "contact.phone": "..." } */
  readonly fieldErrors?: Record<string, string>

  constructor(code: AppErrorCode, message?: string, fieldErrors?: Record<string, string>) {
    super(message ?? code)
    this.name = "AppError"
    this.code = code
    this.fieldErrors = fieldErrors
  }
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError
}

export function getErrorCode(error: unknown): AppErrorCode {
  return isAppError(error) ? error.code : "unknown"
}

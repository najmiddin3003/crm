/**
 * Service layer xatolari. Real API ulanganda HTTP status kodlari shu kodlarga
 * o‘giriladi: 401 → unauthorized, 403 → forbidden, 404 → not_found,
 * 400/422 → validation, 409 → conflict, tarmoq xatosi → network.
 * Foydalanuvchiga ko‘rsatiladigan matn i18n'dagi `errors.<code>` dan olinadi.
 */
export type AppErrorCode =
  | "unauthorized"
  | "forbidden"
  | "not_found"
  | "validation"
  | "conflict"
  | "network"
  | "unknown"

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

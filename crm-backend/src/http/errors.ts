/**
 * Xatolar — panel bilan kelishilgan format (crm-sotuv-paneli/docs/API.md → "Xatolar").
 *
 * Javob tanasi: `{ code, message?, fieldErrors? }`. Panel `code` bo'yicha o'zining
 * `AppError` iga o'giradi va matnni lug'atdan oladi — shuning uchun `message` faqat
 * qo'shimcha izoh, ichki tafsilot (stack, baza xatosi) hech qachon yuborilmaydi.
 */

export const ERROR_CODES = [
  "validation",
  "unauthorized",
  "forbidden",
  "not_found",
  "conflict",
  "too_many_requests",
  "unavailable",
  "unknown",
] as const
export type ErrorCode = (typeof ERROR_CODES)[number]

export const STATUS_BY_CODE: Record<ErrorCode, number> = {
  validation: 400,
  unauthorized: 401,
  forbidden: 403,
  not_found: 404,
  conflict: 409,
  too_many_requests: 429,
  /** Tashqi xizmat (masalan, Telegram API) javob bermadi — vaqtinchalik, keyinroq urinib ko'rish mumkin. */
  unavailable: 503,
  unknown: 500,
}

/** Panel tarjima qiladigan maydon xatosi kodlari. */
export const FIELD_ERROR_CODES = [
  "required",
  "invalid",
  "duplicate",
  "future",
  "date_order",
  "self",
  "last_director",
  "not_connected",
  "not_configured",
  "empty",
] as const
export type FieldErrorCode = (typeof FIELD_ERROR_CODES)[number]
export type FieldErrors = Record<string, FieldErrorCode>

export function isFieldErrorCode(value: unknown): value is FieldErrorCode {
  return typeof value === "string" && (FIELD_ERROR_CODES as readonly string[]).includes(value)
}

export class AppError extends Error {
  readonly code: ErrorCode
  readonly fieldErrors: FieldErrors | undefined
  /** Mijozga yuboriladigan izoh (berilmagan bo'lsa — yuborilmaydi). */
  readonly publicMessage: string | undefined

  constructor(code: ErrorCode, message?: string, fieldErrors?: FieldErrors) {
    super(message ?? code)
    this.name = "AppError"
    this.code = code
    this.publicMessage = message
    this.fieldErrors = fieldErrors && Object.keys(fieldErrors).length > 0 ? fieldErrors : undefined
  }

  get status(): number {
    return STATUS_BY_CODE[this.code]
  }

  toBody(): { code: ErrorCode; message?: string; fieldErrors?: FieldErrors } {
    return {
      code: this.code,
      ...(this.publicMessage ? { message: this.publicMessage } : {}),
      ...(this.fieldErrors ? { fieldErrors: this.fieldErrors } : {}),
    }
  }
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError
}

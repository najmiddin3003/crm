import type { ErrorRequestHandler, RequestHandler } from "express"

import { AppError } from "./errors.ts"

/** Hech bir yo'lga to'g'ri kelmagan so'rov. */
export const notFoundHandler: RequestHandler = (_req, _res, next) => {
  next(new AppError("not_found"))
}

/** express.json() xatolari (`type` va `status` maydonlari bilan keladi). */
interface BodyParserError {
  type?: unknown
  status?: unknown
}

function bodyParserStatus(error: unknown): number | null {
  if (error === null || typeof error !== "object") return null
  const { type, status } = error as BodyParserError
  if (typeof type !== "string" || typeof status !== "number") return null
  return status >= 400 && status < 500 ? status : null
}

/**
 * Yagona xato javobi. Kutilgan xatolar (`AppError`, noto'g'ri JSON) — o'z kodi bilan;
 * kutilmagan xato — 500 `unknown`, tafsiloti faqat logga yoziladi.
 */
export const errorHandler: ErrorRequestHandler = (error, req, res, next) => {
  if (res.headersSent) {
    next(error)
    return
  }

  if (error instanceof AppError) {
    res.status(error.status).json(error.toBody())
    return
  }

  const parserStatus = bodyParserStatus(error)
  if (parserStatus !== null) {
    res.status(parserStatus).json({ code: "validation" })
    return
  }

  req.log.error({ err: error }, "Kutilmagan xato")
  res.status(500).json({ code: "unknown" })
}

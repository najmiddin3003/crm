"use client"

import { useCallback } from "react"

import { useT } from "@/i18n/client"
import { getErrorCode } from "@/services/core/errors"

/** Service xatosini foydalanuvchiga tushunarli matnga aylantiradi (toast va xabarlar uchun). */
export function useErrorMessage() {
  const t = useT()
  return useCallback((error: unknown) => t(`errors.${getErrorCode(error)}`), [t])
}

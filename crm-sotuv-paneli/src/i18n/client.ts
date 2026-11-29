"use client"

import { useMemo } from "react"

import { defaultLocale } from "./config"
import { createTranslator, type Translator } from "./translate"

/**
 * Client komponentlar uchun tarjima hook'i.
 * Til tanlash qo‘shilganda joriy til shu yerda (context/cookie'dan) olinadi.
 */
export function useT(): Translator {
  return useMemo(() => createTranslator(defaultLocale), [])
}

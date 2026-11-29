"use client"

import { useEffect, useSyncExternalStore } from "react"

import {
  applyResolvedTheme,
  getResolvedTheme,
  getStoredTheme,
  setStoredTheme,
  subscribeToTheme,
  type ResolvedTheme,
  type Theme,
} from "./theme-store"

// Server render paytida foydalanuvchi tanlovi noma'lum — standart qiymatlar.
const getServerTheme = (): Theme => "system"
const getServerResolvedTheme = (): ResolvedTheme => "light"

export function useTheme() {
  const theme = useSyncExternalStore(subscribeToTheme, getStoredTheme, getServerTheme)
  const resolvedTheme = useSyncExternalStore(
    subscribeToTheme,
    getResolvedTheme,
    getServerResolvedTheme
  )
  return { theme, resolvedTheme, setTheme: setStoredTheme }
}

/**
 * "Tizim" rejimida operatsion tizim mavzusi o'zgarsa, <html> klassini yangilaydi.
 * AppProviders ichida bir marta render qilinadi.
 */
export function ThemeSync() {
  const { resolvedTheme } = useTheme()
  useEffect(() => {
    applyResolvedTheme(resolvedTheme)
  }, [resolvedTheme])
  return null
}

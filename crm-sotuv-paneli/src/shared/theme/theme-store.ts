/**
 * Mavzu (yorug'/qorong'i) holati. Tanlov localStorage'da saqlanadi.
 *
 * Birinchi chizishdan oldin to'g'ri mavzu qo'yilishi uchun `themeScript`
 * root layout'dagi <head> ichida sinxron ishlaydi (Next.js "Preventing Flash" usuli).
 * React tomoni esa shu store'ga useSyncExternalStore orqali obuna bo'ladi.
 */

export type Theme = "light" | "dark" | "system"
export type ResolvedTheme = "light" | "dark"

export const THEMES: readonly Theme[] = ["light", "dark", "system"]

const STORAGE_KEY = "theme"
const DARK_QUERY = "(prefers-color-scheme: dark)"

/** <head> ichida, sahifa chizilishidan oldin bajariladigan skript. */
export const themeScript = `(function(){try{var t=localStorage.getItem(${JSON.stringify(
  STORAGE_KEY
)})||"system";var d=t==="dark"||(t==="system"&&window.matchMedia(${JSON.stringify(
  DARK_QUERY
)}).matches);var r=document.documentElement;r.classList.toggle("dark",d);r.style.colorScheme=d?"dark":"light"}catch(e){}})()`

function isTheme(value: unknown): value is Theme {
  return value === "light" || value === "dark" || value === "system"
}

export function getStoredTheme(): Theme {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY)
    return isTheme(value) ? value : "system"
  } catch {
    return "system"
  }
}

function getSystemTheme(): ResolvedTheme {
  return window.matchMedia(DARK_QUERY).matches ? "dark" : "light"
}

export function getResolvedTheme(): ResolvedTheme {
  const theme = getStoredTheme()
  return theme === "system" ? getSystemTheme() : theme
}

export function applyResolvedTheme(resolved: ResolvedTheme) {
  const root = document.documentElement
  root.classList.toggle("dark", resolved === "dark")
  root.style.colorScheme = resolved
}

const listeners = new Set<() => void>()

function notify() {
  for (const listener of listeners) listener()
}

export function subscribeToTheme(listener: () => void) {
  listeners.add(listener)
  const media = window.matchMedia(DARK_QUERY)
  media.addEventListener("change", listener)
  // Boshqa tabda mavzu o'zgarsa ham sinxronlanadi.
  window.addEventListener("storage", listener)
  return () => {
    listeners.delete(listener)
    media.removeEventListener("change", listener)
    window.removeEventListener("storage", listener)
  }
}

export function setStoredTheme(theme: Theme) {
  try {
    window.localStorage.setItem(STORAGE_KEY, theme)
  } catch {
    // localStorage mavjud bo'lmasa (masalan, maxfiy rejim) — faqat joriy sahifaga qo'llanadi.
  }
  applyResolvedTheme(theme === "system" ? getSystemTheme() : theme)
  notify()
}

"use client"

import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useCallback } from "react"

type QueryValue = string | number | null | undefined

/**
 * Sahifa holatini URL'da saqlash (?search=...&status=...&page=2).
 * Afzalligi: havolani boshqa xodimga yuborsa — xuddi shu filtr ochiladi, "Orqaga" tugmasi ishlaydi.
 *
 * `useSearchParams` ishlatgani uchun komponent `<Suspense>` ichida bo‘lishi kerak.
 */
export function useQueryState() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()

  const get = useCallback((key: string) => searchParams.get(key) ?? undefined, [searchParams])

  /** Qiymatlarni yangilaydi. Bo‘sh qiymat — parametr o‘chiriladi. Filtr o‘zgarsa sahifa 1 ga qaytadi. */
  const set = useCallback(
    (patch: Record<string, QueryValue>, options: { resetPage?: boolean } = {}) => {
      const next = new URLSearchParams(searchParams.toString())
      for (const [key, value] of Object.entries(patch)) {
        if (value === undefined || value === null || value === "") next.delete(key)
        else next.set(key, String(value))
      }
      if ((options.resetPage ?? true) && !("page" in patch)) next.delete("page")
      const query = next.toString()
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false })
    },
    [searchParams, router, pathname]
  )

  return { get, set, searchParams }
}

/** URL'dagi qiymat ruxsat etilganlar ro‘yxatida bo‘lsa — qaytaradi, aks holda undefined. */
export function pickEnum<T extends string>(value: string | undefined, allowed: readonly T[]): T | undefined {
  return value && (allowed as readonly string[]).includes(value) ? (value as T) : undefined
}

export function pickPositiveInt(value: string | undefined, fallback: number): number {
  const parsed = Number(value)
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback
}

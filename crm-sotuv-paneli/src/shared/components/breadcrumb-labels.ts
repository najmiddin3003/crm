"use client"

import { useEffect, useSyncExternalStore } from "react"

/**
 * Sahifa yo‘li (breadcrumb) uchun dinamik nomlar: masalan, `/centers/65a…` → "Bilim Plus".
 * Sahifa `useBreadcrumbLabel(id, name)` chaqiradi, header esa shu nomni ko‘rsatadi.
 */
const labels = new Map<string, string>()
const listeners = new Set<() => void>()
let snapshot: ReadonlyMap<string, string> = new Map()

function emit() {
  snapshot = new Map(labels)
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

const getSnapshot = () => snapshot

export function useBreadcrumbLabels(): ReadonlyMap<string, string> {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

/** URL segmenti uchun ko‘rinadigan nom. Sahifa yopilganda nom o‘chiriladi. */
export function useBreadcrumbLabel(segment: string | undefined, label: string | undefined) {
  useEffect(() => {
    if (!segment || !label) return
    labels.set(segment, label)
    emit()
    return () => {
      labels.delete(segment)
      emit()
    }
  }, [segment, label])
}

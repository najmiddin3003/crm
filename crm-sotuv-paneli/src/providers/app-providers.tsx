"use client"

import type { ReactNode } from "react"

import { ThemeSync } from "@/shared/theme"
import { Toaster } from "@/shared/ui/sonner"
import { TooltipProvider } from "@/shared/ui/tooltip"

import { QueryProvider } from "./query-provider"

/**
 * Ilova bo‘ylab provider'lar.
 * Keyingi bosqich: AuthProvider (3-bosqich).
 */
export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <QueryProvider>
      <TooltipProvider delayDuration={200}>
        <ThemeSync />
        {children}
        <Toaster position="top-right" richColors closeButton />
      </TooltipProvider>
    </QueryProvider>
  )
}

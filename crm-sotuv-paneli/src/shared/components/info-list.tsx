import type { ReactNode } from "react"

import { cn } from "@/shared/lib/utils"

/** "Nomi: qiymat" ko‘rinishidagi ro‘yxat (markaz, server, lid tafsilotlari uchun). */
export function InfoList({ children, className }: { children: ReactNode; className?: string }) {
  return <dl className={cn("divide-y", className)}>{children}</dl>
}

export function InfoRow({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <dt className="shrink-0 text-sm text-muted-foreground">{label}</dt>
      <dd className="flex min-w-0 items-center gap-1 text-sm font-medium sm:justify-end sm:text-right">{children}</dd>
    </div>
  )
}

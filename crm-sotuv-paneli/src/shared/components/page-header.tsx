import type { ReactNode } from "react"

import { cn } from "@/shared/lib/utils"

interface PageHeaderProps {
  title: ReactNode
  description?: ReactNode
  /** O‘ng tomondagi tugmalar (masalan, "Markaz qo‘shish"). */
  actions?: ReactNode
  className?: string
}

/** Har bir sahifaning yuqori qismi: sarlavha, izoh va amallar. */
export function PageHeader({ title, description, actions, className }: PageHeaderProps) {
  return (
    <div className={cn("flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="min-w-0 space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-balance sm:text-3xl">{title}</h1>
        {description && <p className="text-sm text-pretty text-muted-foreground sm:text-base">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

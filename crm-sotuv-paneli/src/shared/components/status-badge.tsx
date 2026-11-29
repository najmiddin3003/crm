import type { ReactNode } from "react"

import { cn } from "@/shared/lib/utils"
import { Badge } from "@/shared/ui/badge"

/** Holat ranglari — butun panelda bir xil ma’no: yashil = yaxshi, sariq = e’tibor, qizil = muammo. */
export type StatusTone = "success" | "warning" | "danger" | "info" | "neutral" | "primary"

const TONE_CLASSES: Record<StatusTone, string> = {
  success: "border-success/25 bg-success/10 text-success",
  warning: "border-warning/25 bg-warning/10 text-warning",
  danger: "border-destructive/25 bg-destructive/10 text-destructive",
  info: "border-info/25 bg-info/10 text-info",
  neutral: "border-border bg-muted text-muted-foreground",
  primary: "border-primary/25 bg-primary/10 text-primary",
}

interface StatusBadgeProps {
  tone: StatusTone
  children: ReactNode
  /** Rangli nuqta (standart — bor). */
  dot?: boolean
  /** Jiddiy holatlar uchun nuqta "uradi". */
  pulse?: boolean
  className?: string
}

export function StatusBadge({ tone, children, dot = true, pulse = false, className }: StatusBadgeProps) {
  return (
    <Badge variant="outline" className={cn("gap-1.5 font-medium", TONE_CLASSES[tone], className)}>
      {dot && (
        <span className="relative flex size-1.5" aria-hidden>
          {pulse && <span className="absolute inline-flex size-full animate-ping rounded-full bg-current opacity-60" />}
          <span className="relative inline-flex size-1.5 rounded-full bg-current" />
        </span>
      )}
      {children}
    </Badge>
  )
}

/** Ikonka foni va matni uchun (statistika kartasi va h.k.). */
export const TONE_SURFACE: Record<StatusTone, string> = {
  success: "bg-success/10 text-success",
  warning: "bg-warning/10 text-warning",
  danger: "bg-destructive/10 text-destructive",
  info: "bg-info/10 text-info",
  neutral: "bg-muted text-muted-foreground",
  primary: "bg-primary/10 text-primary",
}

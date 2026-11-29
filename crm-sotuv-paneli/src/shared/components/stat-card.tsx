import type { LucideIcon } from "lucide-react"
import Link from "next/link"
import type { ReactNode } from "react"

import { cn } from "@/shared/lib/utils"
import { Card, CardContent } from "@/shared/ui/card"
import { Skeleton } from "@/shared/ui/skeleton"

import { TONE_SURFACE, type StatusTone } from "./status-badge"

interface StatCardProps {
  label: string
  value: ReactNode
  icon: LucideIcon
  /** Qiymat ostidagi izoh (masalan, "3 tasi tugagan"). */
  hint?: ReactNode
  tone?: StatusTone
  loading?: boolean
  /** Bosilganda tegishli ro‘yxatga o‘tish. */
  href?: string
  className?: string
}

export function StatCard({ label, value, icon: Icon, hint, tone = "primary", loading, href, className }: StatCardProps) {
  const body = (
    <Card
      className={cn(
        "h-full gap-0 py-5 transition-colors",
        href && "group-hover:border-primary/40 group-hover:bg-accent/40",
        className
      )}
    >
      <CardContent className="flex items-start justify-between gap-4 px-5">
        <div className="min-w-0 space-y-1.5">
          <p className="text-sm font-medium text-muted-foreground">{label}</p>
          {loading ? (
            <Skeleton className="h-8 w-20" />
          ) : (
            <p className="text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">{value}</p>
          )}
          {hint !== undefined &&
            (loading ? <Skeleton className="h-4 w-28" /> : <p className="text-xs text-muted-foreground">{hint}</p>)}
        </div>
        <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-lg", TONE_SURFACE[tone])}>
          <Icon className="size-5" aria-hidden />
        </span>
      </CardContent>
    </Card>
  )

  if (!href) return body
  return (
    <Link href={href} className="group block rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2">
      {body}
    </Link>
  )
}

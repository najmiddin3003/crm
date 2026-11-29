import { ArrowLeftIcon, type LucideIcon } from "lucide-react"
import Link from "next/link"

import { cn } from "@/shared/lib/utils"
import { Button } from "@/shared/ui/button"

interface StatusViewProps {
  code: string
  title: string
  description: string
  actionLabel: string
  actionHref: string
  icon: LucideIcon
  tone?: "default" | "destructive"
  className?: string
}

/** 403, 404 va shunga o‘xshash holat sahifalari uchun umumiy ko‘rinish. */
export function StatusView({
  code,
  title,
  description,
  actionLabel,
  actionHref,
  icon: Icon,
  tone = "default",
  className,
}: StatusViewProps) {
  return (
    <div className={cn("flex flex-1 flex-col items-center justify-center px-4 py-16 text-center", className)}>
      <div
        className={cn(
          "mb-6 flex size-16 items-center justify-center rounded-2xl",
          tone === "destructive" ? "bg-destructive/10 text-destructive" : "bg-primary/10 text-primary"
        )}
      >
        <Icon className="size-8" aria-hidden />
      </div>
      <p className="font-mono text-sm font-medium text-muted-foreground">{code}</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-balance sm:text-3xl">{title}</h1>
      <p className="mt-3 max-w-md text-sm text-pretty text-muted-foreground sm:text-base">{description}</p>
      <Button asChild className="mt-8">
        <Link href={actionHref}>
          <ArrowLeftIcon />
          {actionLabel}
        </Link>
      </Button>
    </div>
  )
}

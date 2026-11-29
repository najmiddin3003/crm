import { cn } from "@/shared/lib/utils"

/** Yuklama chegaralari: 75%+ — e’tibor, 90%+ — xavfli. */
export function usageTone(value: number): "normal" | "warning" | "danger" {
  if (value >= 90) return "danger"
  if (value >= 75) return "warning"
  return "normal"
}

const BAR_CLASS = { normal: "bg-primary", warning: "bg-warning", danger: "bg-destructive" } as const

interface UsageMeterProps {
  label: string
  value: number
  className?: string
}

/** CPU / RAM / disk yuklamasi: nom, chiziq va foiz (raqam doim ko‘rinadi — rang yolg‘iz o‘zi ma’no tashimaydi). */
export function UsageMeter({ label, value, className }: UsageMeterProps) {
  const tone = usageTone(value)
  const rounded = Math.round(value)
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <span className="w-9 shrink-0 text-xs text-muted-foreground">{label}</span>
      <div
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={rounded}
        className="h-1.5 min-w-12 flex-1 overflow-hidden rounded-full bg-muted"
      >
        <div className={cn("h-full rounded-full transition-[width]", BAR_CLASS[tone])} style={{ width: `${Math.min(100, value)}%` }} />
      </div>
      <span
        className={cn(
          "w-9 shrink-0 text-right text-xs tabular-nums",
          tone === "danger" ? "font-semibold text-destructive" : tone === "warning" ? "font-medium text-warning" : "text-foreground"
        )}
      >
        {rounded}%
      </span>
    </div>
  )
}

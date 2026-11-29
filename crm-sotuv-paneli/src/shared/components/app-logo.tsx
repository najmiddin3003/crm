import { GraduationCapIcon } from "lucide-react"

import { getT } from "@/i18n"
import { cn } from "@/shared/lib/utils"

const t = getT()

interface AppLogoProps {
  className?: string
  /** Faqat belgi (masalan, yig‘ilgan menyuda). */
  iconOnly?: boolean
  /** To‘q fonda (login sahifasidagi brend paneli) ishlatish uchun. */
  inverted?: boolean
}

export function AppLogo({ className, iconOnly = false, inverted = false }: AppLogoProps) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-lg shadow-sm",
          inverted ? "bg-white/15 text-white ring-1 ring-white/25" : "bg-primary text-primary-foreground"
        )}
        aria-hidden
      >
        <GraduationCapIcon className="size-5" />
      </span>
      {!iconOnly && (
        <span className={cn("text-base font-semibold tracking-tight", inverted && "text-white")}>
          {t("common.appName")}
        </span>
      )}
    </span>
  )
}

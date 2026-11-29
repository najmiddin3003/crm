import { Loader2Icon } from "lucide-react"

import { getT } from "@/i18n"
import { cn } from "@/shared/lib/utils"

const t = getT()

function Spinner({ className, ...props }: React.ComponentProps<"svg">) {
  return (
    <Loader2Icon
      role="status"
      aria-label={t("common.states.loading")}
      className={cn("size-4 animate-spin", className)}
      {...props}
    />
  )
}

export { Spinner }

import { getT } from "@/i18n"
import { Spinner } from "@/shared/ui/spinner"

import { AppLogo } from "./app-logo"

const t = getT()

/** Sessiya aniqlanguncha ko‘rsatiladigan ekran (server prerender'da ham shu chiqadi). */
export function PanelLoading() {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-5 bg-muted/40 p-4">
      <AppLogo />
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <Spinner />
        {t("auth.session.loading")}
      </p>
    </div>
  )
}

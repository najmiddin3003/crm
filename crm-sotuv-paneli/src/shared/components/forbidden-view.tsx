import { ShieldXIcon } from "lucide-react"

import { getHomePath } from "@/config/routes"
import { getT } from "@/i18n"

import { StatusView } from "./status-view"

const t = getT()

export function ForbiddenView() {
  return (
    <StatusView
      code={t("pages.forbidden.code")}
      title={t("pages.forbidden.title")}
      description={t("pages.forbidden.description")}
      actionLabel={t("pages.forbidden.backHome")}
      actionHref={getHomePath()}
      icon={ShieldXIcon}
      tone="destructive"
    />
  )
}

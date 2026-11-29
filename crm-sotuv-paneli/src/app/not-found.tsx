import { FileQuestionIcon } from "lucide-react"
import type { Metadata } from "next"

import { getHomePath } from "@/config/routes"
import { getT } from "@/i18n"
import { StatusView } from "@/shared/components/status-view"

const t = getT()

export const metadata: Metadata = { title: t("pages.notFound.title") }

export default function NotFound() {
  return (
    <main className="flex min-h-svh flex-col bg-muted/30">
      <StatusView
        code={t("pages.notFound.code")}
        title={t("pages.notFound.title")}
        description={t("pages.notFound.description")}
        actionLabel={t("pages.notFound.backHome")}
        actionHref={getHomePath()}
        icon={FileQuestionIcon}
      />
    </main>
  )
}

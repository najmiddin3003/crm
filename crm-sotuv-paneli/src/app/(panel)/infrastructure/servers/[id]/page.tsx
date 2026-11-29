import type { Metadata } from "next"
import { Suspense } from "react"

import { getT } from "@/i18n"
import { ServerDetailView } from "@/modules/infrastructure/views/server-detail-view"

const t = getT()

export const metadata: Metadata = { title: t("infrastructure.servers.title") }

export default function Page() {
  return (
    <Suspense>
      <ServerDetailView />
    </Suspense>
  )
}

import type { Metadata } from "next"
import { Suspense } from "react"

import { getT } from "@/i18n"
import { ServersListView } from "@/modules/infrastructure/views/servers-list-view"

const t = getT()

export const metadata: Metadata = { title: t("infrastructure.servers.title") }

export default function Page() {
  return (
    <Suspense>
      <ServersListView />
    </Suspense>
  )
}

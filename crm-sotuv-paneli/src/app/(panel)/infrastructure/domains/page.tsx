import type { Metadata } from "next"
import { Suspense } from "react"

import { getT } from "@/i18n"
import { DomainsView } from "@/modules/infrastructure/views/domains-view"

const t = getT()

export const metadata: Metadata = { title: t("infrastructure.domains.title") }

export default function Page() {
  return (
    <Suspense>
      <DomainsView />
    </Suspense>
  )
}

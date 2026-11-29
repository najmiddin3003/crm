import type { Metadata } from "next"
import { Suspense } from "react"

import { getT } from "@/i18n"
import { CentersListView } from "@/modules/centers/views/centers-list-view"

const t = getT()

export const metadata: Metadata = { title: t("nav.centers.label") }

// Ro'yxat holati URL'da (useSearchParams) — shuning uchun Suspense ichida.
export default function CentersPage() {
  return (
    <Suspense>
      <CentersListView />
    </Suspense>
  )
}

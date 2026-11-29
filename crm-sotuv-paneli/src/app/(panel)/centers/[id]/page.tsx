import type { Metadata } from "next"
import { Suspense } from "react"

import { getT } from "@/i18n"
import { CenterDetailView } from "@/modules/centers/views/center-detail-view"

const t = getT()

export const metadata: Metadata = { title: t("nav.centers.label") }

// Tab holati URL'da (?tab=) — shuning uchun Suspense ichida.
export default function CenterPage() {
  return (
    <Suspense>
      <CenterDetailView />
    </Suspense>
  )
}

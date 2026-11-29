import type { Metadata } from "next"
import { Suspense } from "react"

import { getT } from "@/i18n"
import { SalesView } from "@/modules/sales/views/sales-view"

const t = getT()

export const metadata: Metadata = { title: t("nav.sales.label") }

// Ko'rinish (doska/ro'yxat), filtr va sahifa URL'da (useSearchParams) — shuning uchun Suspense ichida.
export default function SalesPage() {
  return (
    <Suspense>
      <SalesView />
    </Suspense>
  )
}

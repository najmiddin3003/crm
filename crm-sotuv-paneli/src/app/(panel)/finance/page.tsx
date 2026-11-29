import type { Metadata } from "next"
import { Suspense } from "react"

import { getT } from "@/i18n"
import { FinanceView } from "@/modules/finance/views/finance-view"

const t = getT()

export const metadata: Metadata = { title: t("nav.finance.label") }

// Tab, filtr va sahifa URL'da (useSearchParams) — shuning uchun Suspense ichida.
export default function FinancePage() {
  return (
    <Suspense>
      <FinanceView />
    </Suspense>
  )
}

import type { Metadata } from "next"

import { getT } from "@/i18n"
import { LeadDetailView } from "@/modules/sales/views/lead-detail-view"

const t = getT()

export const metadata: Metadata = { title: t("nav.sales.label") }

export default function LeadPage() {
  return <LeadDetailView />
}

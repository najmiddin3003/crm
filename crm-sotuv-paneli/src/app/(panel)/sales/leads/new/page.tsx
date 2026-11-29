import type { Metadata } from "next"

import { getT } from "@/i18n"
import { LeadCreateView } from "@/modules/sales/views/lead-form-views"

const t = getT()

export const metadata: Metadata = { title: t("sales.form.createTitle") }

export default function NewLeadPage() {
  return <LeadCreateView />
}

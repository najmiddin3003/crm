import type { Metadata } from "next"

import { getT } from "@/i18n"
import { LeadEditView } from "@/modules/sales/views/lead-form-views"

const t = getT()

export const metadata: Metadata = { title: t("sales.form.editTitle") }

export default function EditLeadPage() {
  return <LeadEditView />
}

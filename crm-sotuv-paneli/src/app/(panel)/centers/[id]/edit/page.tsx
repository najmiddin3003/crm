import type { Metadata } from "next"

import { getT } from "@/i18n"
import { CenterEditView } from "@/modules/centers/views/center-form-views"

const t = getT()

export const metadata: Metadata = { title: t("centers.form.editTitle") }

export default function EditCenterPage() {
  return <CenterEditView />
}

import type { Metadata } from "next"

import { getT } from "@/i18n"
import { CenterCreateView } from "@/modules/centers/views/center-form-views"

const t = getT()

export const metadata: Metadata = { title: t("centers.form.createTitle") }

export default function NewCenterPage() {
  return <CenterCreateView />
}

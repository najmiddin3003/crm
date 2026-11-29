import type { Metadata } from "next"

import { getT } from "@/i18n"
import { ServerEditView } from "@/modules/infrastructure/views/server-form-views"

const t = getT()

export const metadata: Metadata = { title: t("infrastructure.serverForm.editTitle") }

export default function Page() {
  return <ServerEditView />
}

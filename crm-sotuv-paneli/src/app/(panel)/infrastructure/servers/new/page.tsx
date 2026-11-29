import type { Metadata } from "next"

import { getT } from "@/i18n"
import { ServerCreateView } from "@/modules/infrastructure/views/server-form-views"

const t = getT()

export const metadata: Metadata = { title: t("infrastructure.serverForm.createTitle") }

export default function Page() {
  return <ServerCreateView />
}

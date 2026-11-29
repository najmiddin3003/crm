import type { Metadata } from "next"

import { getT } from "@/i18n"
import { SettingsView } from "@/modules/settings/views/settings-view"

const t = getT()

export const metadata: Metadata = { title: t("nav.settings.label") }

export default function SettingsPage() {
  return <SettingsView />
}

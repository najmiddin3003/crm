import type { Metadata } from "next"

import { getT } from "@/i18n"
import { ForbiddenView } from "@/shared/components/forbidden-view"

const t = getT()

export const metadata: Metadata = { title: t("pages.forbidden.title") }

/** Proxy ruxsatsiz sahifani shu yerga rewrite qiladi (brauzerdagi manzil o'zgarmaydi). */
export default function ForbiddenPage() {
  return <ForbiddenView />
}

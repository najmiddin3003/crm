import type { Metadata } from "next"
import { Suspense } from "react"

import { getT } from "@/i18n"
import { UsersView } from "@/modules/users/views/users-view"

const t = getT()

export const metadata: Metadata = { title: t("nav.users.label") }

// Filtr va sahifa URL'da (useSearchParams) — shuning uchun Suspense ichida.
export default function UsersPage() {
  return (
    <Suspense>
      <UsersView />
    </Suspense>
  )
}

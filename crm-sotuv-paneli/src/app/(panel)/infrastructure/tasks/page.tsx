import type { Metadata } from "next"
import { Suspense } from "react"

import { getT } from "@/i18n"
import { TasksView } from "@/modules/infrastructure/views/tasks-view"

const t = getT()

export const metadata: Metadata = { title: t("infrastructure.tasks.title") }

export default function Page() {
  return (
    <Suspense>
      <TasksView />
    </Suspense>
  )
}

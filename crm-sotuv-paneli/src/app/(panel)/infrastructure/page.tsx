import type { Metadata } from "next"

import { getT } from "@/i18n"
import { InfrastructureOverview } from "@/modules/infrastructure/components/infrastructure-overview"
import { PageHeader } from "@/shared/components/page-header"

const t = getT()

export const metadata: Metadata = { title: t("infrastructure.title") }

export default function InfrastructurePage() {
  return (
    <div className="space-y-6">
      <PageHeader title={t("infrastructure.title")} description={t("infrastructure.description")} />
      <InfrastructureOverview />
    </div>
  )
}

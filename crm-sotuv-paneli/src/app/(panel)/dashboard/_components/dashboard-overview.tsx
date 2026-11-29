"use client"

import { useT } from "@/i18n/client"
import { useSession } from "@/modules/auth/components/session-gate"
import { InfrastructureOverview } from "@/modules/infrastructure/components/infrastructure-overview"
import { SalesDashboard } from "@/modules/sales/components/sales-dashboard"
import { PageHeader } from "@/shared/components/page-header"

import { DirectorDashboard } from "./director-dashboard"
import { DirectorStats, SalesStats } from "./role-stats"

/** Har bir rol o‘z bosh sahifasini ko‘radi: IT (6-bosqich), sotuv (7), direktor (8). */
export function DashboardOverview() {
  const t = useT()
  const { user } = useSession()
  const firstName = user.fullName.split(" ")[0]
  const greeting = (
    <PageHeader
      title={t("pages.dashboard.greeting", { name: firstName })}
      description={t("pages.dashboard.roleLine", { role: t(`enums.role.${user.role}`) })}
    />
  )

  // IT xodimi — to‘liq IT dashboard (6-bosqich).
  if (user.role === "it") {
    return (
      <div className="space-y-8">
        {greeting}
        <InfrastructureOverview />
      </div>
    )
  }

  // Sotuv menejeri — statistika, bugungi qadamlar, voronka, muddati tugayotgan markazlar (7-bosqich).
  if (user.role === "sales") {
    return (
      <div className="space-y-8">
        {greeting}
        <section aria-labelledby="dashboard-stats" className="space-y-4">
          <h2 id="dashboard-stats" className="sr-only">
            {t("pages.dashboard.statsTitle")}
          </h2>
          <SalesStats />
        </section>
        <SalesDashboard />
      </div>
    )
  }

  // Direktor — g‘azna, grafik, diqqat talab qiladigan markazlar, menejerlar natijalari (8-bosqich).
  return (
    <div className="space-y-8">
      {greeting}
      <section aria-labelledby="dashboard-stats" className="space-y-4">
        <h2 id="dashboard-stats" className="sr-only">
          {t("pages.dashboard.statsTitle")}
        </h2>
        <DirectorStats />
      </section>
      <DirectorDashboard />
    </div>
  )
}

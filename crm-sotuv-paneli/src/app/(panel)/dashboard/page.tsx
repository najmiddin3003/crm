import type { Metadata } from "next"

import { getT } from "@/i18n"

import { DashboardOverview } from "./_components/dashboard-overview"

const t = getT()

export const metadata: Metadata = { title: t("nav.dashboard.label") }

export default function DashboardPage() {
  return <DashboardOverview />
}

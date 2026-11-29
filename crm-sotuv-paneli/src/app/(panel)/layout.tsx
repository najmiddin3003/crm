import { Suspense, type ReactNode } from "react"

import { RouteGuard } from "@/modules/auth/components/route-guard"
import { SessionGate } from "@/modules/auth/components/session-gate"
import { PanelLoading } from "@/shared/components/panel-loading"

import { PanelShell } from "./_components/panel-shell"

/**
 * Himoyalangan panel sahifalari.
 * Himoya qatlamlari: proxy (server, optimistik) → SessionGate (sessiya) → RouteGuard (rol)
 * → service/API (ma’lumot darajasida, eng muhimi).
 */
export default function PanelLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<PanelLoading />}>
      <SessionGate>
        <PanelShell>
          <RouteGuard>{children}</RouteGuard>
        </PanelShell>
      </SessionGate>
    </Suspense>
  )
}

import type { ReactNode } from "react"

import { InfrastructureNav } from "@/modules/infrastructure/components/infrastructure-nav"

/** IT bo‘limi: umumiy, serverlar, domenlar va SSL, vazifalar — bitta navigatsiya bilan. */
export default function InfrastructureLayout({ children }: { children: ReactNode }) {
  return (
    <div className="space-y-6">
      <InfrastructureNav />
      {children}
    </div>
  )
}

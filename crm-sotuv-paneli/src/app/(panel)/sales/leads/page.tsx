import { redirect } from "next/navigation"

import { ROUTES } from "@/config/routes"

// "Lidlar" breadcrumb havolasi — alohida sahifa yo'q, sotuv bo'limining ro'yxat ko'rinishi ochiladi.
export default function LeadsIndexPage() {
  redirect(`${ROUTES.sales}?view=list`)
}

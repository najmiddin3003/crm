import { redirect } from "next/navigation"

import { getHomePath } from "@/config/routes"

/** Proxy "/" ni o'zi yo'naltiradi; bu — zaxira yo'l. */
export default function Home() {
  redirect(getHomePath())
}

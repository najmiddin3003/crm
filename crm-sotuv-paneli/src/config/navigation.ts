/**
 * Asosiy menyu. Har bir bo‘lim faqat unga kirish ruxsati bo‘lgan rolga ko‘rinadi —
 * ko‘rinish `routes.ts` dagi qoidalardan hisoblanadi (alohida ruxsat yozilmaydi).
 */
import {
  Building2Icon,
  LayoutDashboardIcon,
  type LucideIcon,
  ServerIcon,
  SettingsIcon,
  TargetIcon,
  UsersIcon,
  WalletIcon,
} from "lucide-react"

import type { MessageKey } from "@/i18n"

import type { Permission } from "./rbac"
import { canAccessPath, ROUTES } from "./routes"

export type NavGroup = "main" | "management" | "system"

export const NAV_GROUPS: readonly NavGroup[] = ["main", "management", "system"]

export interface NavItem {
  key: string
  group: NavGroup
  href: string
  labelKey: MessageKey
  descriptionKey: MessageKey
  icon: LucideIcon
}

export const NAV_ITEMS: readonly NavItem[] = [
  { key: "dashboard", group: "main", href: ROUTES.dashboard, labelKey: "nav.dashboard.label", descriptionKey: "nav.dashboard.description", icon: LayoutDashboardIcon },
  { key: "centers", group: "management", href: ROUTES.centers, labelKey: "nav.centers.label", descriptionKey: "nav.centers.description", icon: Building2Icon },
  { key: "sales", group: "management", href: ROUTES.sales, labelKey: "nav.sales.label", descriptionKey: "nav.sales.description", icon: TargetIcon },
  { key: "infrastructure", group: "management", href: ROUTES.infrastructure, labelKey: "nav.infrastructure.label", descriptionKey: "nav.infrastructure.description", icon: ServerIcon },
  { key: "finance", group: "management", href: ROUTES.finance, labelKey: "nav.finance.label", descriptionKey: "nav.finance.description", icon: WalletIcon },
  { key: "users", group: "system", href: ROUTES.users, labelKey: "nav.users.label", descriptionKey: "nav.users.description", icon: UsersIcon },
  { key: "settings", group: "system", href: ROUTES.settings, labelKey: "nav.settings.label", descriptionKey: "nav.settings.description", icon: SettingsIcon },
]

/** Menyu — samarali ruxsatlar bo‘yicha (topshirilgan huquq bo‘lsa, o‘sha bo‘lim ham ko‘rinadi). */
export function getNavItems(permissions: readonly Permission[]): NavItem[] {
  return NAV_ITEMS.filter((item) => canAccessPath(permissions, item.href))
}

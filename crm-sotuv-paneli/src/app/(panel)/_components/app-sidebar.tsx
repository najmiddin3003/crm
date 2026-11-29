"use client"

import { GraduationCapIcon } from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"

import { getNavItems, NAV_GROUPS } from "@/config/navigation"
import { getHomePath } from "@/config/routes"
import { useT } from "@/i18n/client"
import { useSession } from "@/modules/auth/components/session-gate"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/shared/ui/sidebar"

import { NavUser } from "./nav-user"

/** Yon menyu: faqat rolga ruxsat berilgan bo‘limlar, guruhlab ko‘rsatiladi. */
export function AppSidebar() {
  const t = useT()
  const pathname = usePathname()
  const { user } = useSession()
  const { isMobile, setOpenMobile } = useSidebar()
  const items = getNavItems(user.permissions)

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`)
  const closeOnMobile = () => {
    if (isMobile) setOpenMobile(false)
  }

  return (
    <Sidebar collapsible="icon" variant="inset">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild tooltip={t("common.appName")}>
              <Link href={getHomePath()} onClick={closeOnMobile}>
                <span className="flex aspect-square size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                  <GraduationCapIcon className="size-4" />
                </span>
                <span className="grid flex-1 text-left leading-tight">
                  <span className="truncate font-semibold">{t("common.appName")}</span>
                  <span className="truncate text-xs text-muted-foreground">{t(`enums.role.${user.role}`)}</span>
                </span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        {NAV_GROUPS.map((group) => {
          const groupItems = items.filter((item) => item.group === group)
          if (groupItems.length === 0) return null
          return (
            <SidebarGroup key={group}>
              <SidebarGroupLabel>{t(`shell.sidebar.groups.${group}`)}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {groupItems.map((item) => {
                    const Icon = item.icon
                    const label = t(item.labelKey)
                    return (
                      <SidebarMenuItem key={item.key}>
                        <SidebarMenuButton asChild isActive={isActive(item.href)} tooltip={label}>
                          <Link href={item.href} onClick={closeOnMobile}>
                            <Icon />
                            <span>{label}</span>
                          </Link>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    )
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          )
        })}
      </SidebarContent>

      <SidebarFooter>
        <NavUser />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}

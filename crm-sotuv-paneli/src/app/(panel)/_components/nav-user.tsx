"use client"

import { ChevronsUpDownIcon, LogOutIcon } from "lucide-react"

import { useT } from "@/i18n/client"
import { useSession } from "@/modules/auth/components/session-gate"
import { useLogout } from "@/modules/auth/hooks/use-auth"
import { getInitials } from "@/shared/lib/strings"
import { Avatar, AvatarFallback } from "@/shared/ui/avatar"
import { Badge } from "@/shared/ui/badge"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/dropdown-menu"
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from "@/shared/ui/sidebar"
import { Spinner } from "@/shared/ui/spinner"

/** Yon menyu pastidagi foydalanuvchi bloki: ism, email, rol va chiqish. */
export function NavUser() {
  const t = useT()
  const { user } = useSession()
  const { isMobile } = useSidebar()
  const logout = useLogout()
  const initials = getInitials(user.fullName)

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size="lg"
              className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
              aria-label={t("auth.session.account")}
            >
              <Avatar className="size-8 rounded-lg">
                <AvatarFallback className="rounded-lg bg-primary/10 text-xs font-semibold text-primary">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <span className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-medium">{user.fullName}</span>
                <span className="truncate text-xs text-muted-foreground">{user.email}</span>
              </span>
              <ChevronsUpDownIcon className="ml-auto size-4" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent side={isMobile ? "bottom" : "right"} align="end" sideOffset={6} className="w-64">
            <DropdownMenuLabel className="flex items-center gap-3 font-normal">
              <Avatar className="size-9 rounded-lg">
                <AvatarFallback className="rounded-lg bg-primary/10 text-xs font-semibold text-primary">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <span className="grid min-w-0 gap-1">
                <span className="truncate text-sm font-medium">{user.fullName}</span>
                <Badge variant="secondary" className="w-fit">
                  {t(`enums.role.${user.role}`)}
                </Badge>
              </span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              disabled={logout.isPending}
              onSelect={(event) => {
                event.preventDefault()
                logout.mutate()
              }}
            >
              {logout.isPending ? <Spinner /> : <LogOutIcon />}
              {logout.isPending ? t("auth.session.loggingOut") : t("auth.session.logout")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}

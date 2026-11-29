"use client"

import { useState, type ReactNode } from "react"

import { NotificationBell } from "@/modules/notifications/components/notification-bell"
import { ThemeToggle } from "@/shared/components/theme-toggle"
import { Separator } from "@/shared/ui/separator"
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/shared/ui/sidebar"

import { AppBreadcrumbs } from "./app-breadcrumbs"
import { AppSidebar } from "./app-sidebar"
import { CommandMenu } from "./command-menu"

/** Yon menyu holati (ochiq/yig‘ilgan) shadcn sidebar tomonidan cookie'da saqlanadi. */
function readSidebarDefaultOpen(): boolean {
  const match = document.cookie.match(/(?:^|; )sidebar_state=([^;]*)/)
  return match ? match[1] !== "false" : true
}

/**
 * Panel qobig‘i: yon menyu + yuqori panel (sahifa yo‘li, qidiruv, bildirishnomalar, mavzu).
 * SessionGate ichida, faqat brauzerda render qilinadi — shuning uchun cookie'ni o‘qish xavfsiz.
 */
export function PanelShell({ children }: { children: ReactNode }) {
  const [defaultOpen] = useState(readSidebarDefaultOpen)

  return (
    <SidebarProvider defaultOpen={defaultOpen}>
      <AppSidebar />
      <SidebarInset className="min-w-0">
        <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-2 border-b bg-background/90 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/75 md:rounded-t-xl">
          <SidebarTrigger className="-ml-1" />
          <Separator orientation="vertical" className="mr-1 data-[orientation=vertical]:h-4" />
          <AppBreadcrumbs />
          <div className="ml-auto flex shrink-0 items-center gap-1">
            <CommandMenu />
            <NotificationBell />
            <ThemeToggle />
          </div>
        </header>
        <div className="flex flex-1 flex-col p-4 md:p-6 lg:p-8">
          <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col">{children}</div>
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}

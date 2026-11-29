"use client"

import { Building2Icon, MonitorIcon, MoonIcon, SearchIcon, SunIcon } from "lucide-react"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"

import { getNavItems } from "@/config/navigation"
import { paths } from "@/config/routes"
import { useT } from "@/i18n/client"
import { useSession } from "@/modules/auth/components/session-gate"
import { CenterStatusBadge } from "@/modules/centers/components/center-badges"
import { useCenters } from "@/modules/centers/hooks/use-centers"
import { useDebouncedCallback } from "@/shared/hooks/use-debounced-callback"
import { matchesSearch } from "@/shared/lib/strings"
import { THEMES, useTheme, type Theme } from "@/shared/theme"
import { Button } from "@/shared/ui/button"
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/shared/ui/command"
import { Kbd, KbdGroup } from "@/shared/ui/kbd"

const THEME_ICONS: Record<Theme, typeof SunIcon> = { light: SunIcon, dark: MoonIcon, system: MonitorIcon }

/** Tezkor qidiruv (Ctrl+K / ⌘K): bo‘limlar, o‘quv markazlari va mavzu. */
export function CommandMenu() {
  const t = useT()
  const router = useRouter()
  const { user, canAny } = useSession()
  const { setTheme } = useTheme()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [search, setSearch] = useState("")
  const updateSearch = useDebouncedCallback((value: string) => setSearch(value), 250)

  const canSearchCenters = canAny(["centers:view:all", "centers:view:own"])
  // Markazlar service orqali qidiriladi — har kim faqat o‘ziga ruxsat berilganlarini topadi.
  const centers = useCenters(
    { search, pageSize: 6, sortBy: "name" },
    { enabled: open && canSearchCenters && search.length > 0 }
  )
  const isMac = /Mac|iPhone|iPad/.test(navigator.userAgent)

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault()
        setOpen((value) => !value)
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])

  const changeOpen = (next: boolean) => {
    setOpen(next)
    if (!next) {
      setQuery("")
      setSearch("")
    }
  }

  const run = (action: () => void) => {
    changeOpen(false)
    action()
  }

  const navItems = getNavItems(user.permissions).filter((item) => matchesSearch(query, t(item.labelKey)))
  const centerItems = search ? (centers.data?.items ?? []) : []

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        onClick={() => changeOpen(true)}
        className="size-9 justify-center p-0 text-muted-foreground sm:w-60 sm:justify-start sm:px-3"
        aria-label={t("common.a11y.commandTitle")}
      >
        <SearchIcon />
        <span className="hidden font-normal sm:inline">{t("shell.search.button")}</span>
        <KbdGroup className="ml-auto hidden sm:inline-flex">
          <Kbd>{isMac ? "⌘" : "Ctrl"}</Kbd>
          <Kbd>K</Kbd>
        </KbdGroup>
      </Button>

      <CommandDialog open={open} onOpenChange={changeOpen} shouldFilter={false}>
        <CommandInput
          value={query}
          onValueChange={(value) => {
            setQuery(value)
            updateSearch(value.trim())
          }}
          placeholder={t("shell.search.placeholder")}
        />
        <CommandList>
          <CommandEmpty>{centers.isFetching ? t("shell.search.searching") : t("shell.search.empty")}</CommandEmpty>

          {navItems.length > 0 && (
            <CommandGroup heading={t("shell.search.groups.navigation")}>
              {navItems.map((item) => {
                const Icon = item.icon
                return (
                  <CommandItem key={item.key} value={`nav-${item.key}`} onSelect={() => run(() => router.push(item.href))}>
                    <Icon />
                    {t(item.labelKey)}
                  </CommandItem>
                )
              })}
            </CommandGroup>
          )}

          {centerItems.length > 0 && (
            <CommandGroup heading={t("shell.search.groups.centers")}>
              {centerItems.map((center) => (
                <CommandItem
                  key={center._id}
                  value={`center-${center._id}`}
                  onSelect={() => run(() => router.push(paths.center(center._id)))}
                >
                  <Building2Icon />
                  <span className="truncate">{center.name}</span>
                  <span className="truncate text-xs text-muted-foreground">{center.city}</span>
                  <span className="ml-auto">
                    <CenterStatusBadge status={center.status} />
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}

          {!query && (
            <CommandGroup heading={t("shell.search.groups.theme")}>
              {THEMES.map((theme) => {
                const Icon = THEME_ICONS[theme]
                return (
                  <CommandItem key={theme} value={`theme-${theme}`} onSelect={() => run(() => setTheme(theme))}>
                    <Icon />
                    {t(`common.theme.${theme}`)}
                  </CommandItem>
                )
              })}
            </CommandGroup>
          )}
        </CommandList>
      </CommandDialog>
    </>
  )
}

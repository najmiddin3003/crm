"use client"

import { CheckIcon, ChevronsUpDownIcon } from "lucide-react"
import { useState } from "react"

import { useT } from "@/i18n/client"
import { useCenters } from "@/modules/centers/hooks/use-centers"
import { cn } from "@/shared/lib/utils"
import { Button } from "@/shared/ui/button"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/shared/ui/command"
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/popover"

interface CenterComboboxProps {
  id: string
  value: string
  onChange: (value: string) => void
  /** Tahrirlashda — ro‘yxat yuklanguncha ham tanlangan markaz nomi ko‘rinsin. */
  fallbackName?: string | null
}

/** Markazni qidirib tanlash (ixtiyoriy). Bo‘sh qiymat — markazga bog‘lanmagan. */
export function CenterCombobox({ id, value, onChange, fallbackName }: CenterComboboxProps) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const centers = useCenters({ pageSize: 100, sortBy: "name", sortOrder: "asc" })
  const items = centers.data?.items ?? []
  const selectedName = items.find((center) => center._id === value)?.name ?? (value ? fallbackName : null)

  const select = (next: string) => {
    onChange(next)
    setOpen(false)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="w-full justify-between font-normal"
        >
          <span className={cn("truncate", !selectedName && "text-muted-foreground")}>
            {selectedName ?? t("finance.form.centerNone")}
          </span>
          <ChevronsUpDownIcon className="opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-(--radix-popover-trigger-width) p-0" align="start">
        <Command>
          <CommandInput placeholder={t("finance.form.centerSearch")} />
          <CommandList>
            <CommandEmpty>{t("finance.form.centerEmpty")}</CommandEmpty>
            <CommandGroup>
              <CommandItem value={t("finance.form.centerNone")} onSelect={() => select("")}>
                <CheckIcon className={cn(value ? "opacity-0" : "opacity-100")} />
                <span className="text-muted-foreground">{t("finance.form.centerNone")}</span>
              </CommandItem>
              {items.map((center) => (
                <CommandItem key={center._id} value={`${center.name} ${center.city}`} onSelect={() => select(center._id)}>
                  <CheckIcon className={cn(value === center._id ? "opacity-100" : "opacity-0")} />
                  <span className="truncate">{center.name}</span>
                  <span className="ml-auto text-xs text-muted-foreground">{center.city}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}

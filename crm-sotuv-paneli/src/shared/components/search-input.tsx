"use client"

import { SearchIcon, XIcon } from "lucide-react"
import { useState } from "react"

import { useT } from "@/i18n/client"
import { useDebouncedCallback } from "@/shared/hooks/use-debounced-callback"
import { cn } from "@/shared/lib/utils"
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/shared/ui/input-group"

interface SearchInputProps {
  /** Tashqi qiymat (masalan, URL'dagi ?search=). Tashqaridan o‘zgarsa — maydon ham yangilanadi. */
  value?: string
  /** Yozish to‘xtagach (debounce) chaqiriladi. */
  onSearch: (value: string) => void
  placeholder?: string
  delay?: number
  className?: string
}

export function SearchInput({ value: external = "", onSearch, placeholder, delay = 300, className }: SearchInputProps) {
  const t = useT()
  const [value, setValue] = useState(external)
  // Oxirgi ko‘rilgan/yuborilgan tashqi qiymat. Tashqi qiymat bundan farq qilsa — u tashqaridan
  // o‘zgargan ("Tozalash", "Orqaga" tugmasi) va maydon unga moslanadi. Foydalanuvchi yozayotgan
  // matn esa o‘z so‘rovi URL'ga qaytganda buzilmaydi.
  const [synced, setSynced] = useState(external)
  if (external !== synced) {
    setSynced(external)
    setValue(external)
  }

  const emit = (next: string) => {
    const trimmed = next.trim()
    setSynced(trimmed)
    onSearch(trimmed)
  }
  const debouncedEmit = useDebouncedCallback(emit, delay)

  return (
    <InputGroup className={cn("w-full sm:max-w-xs", className)}>
      <InputGroupAddon>
        <SearchIcon />
      </InputGroupAddon>
      <InputGroupInput
        type="search"
        value={value}
        placeholder={placeholder ?? t("table.searchPlaceholder")}
        aria-label={placeholder ?? t("table.searchPlaceholder")}
        onChange={(event) => {
          setValue(event.target.value)
          debouncedEmit(event.target.value)
        }}
      />
      {value && (
        <InputGroupAddon align="inline-end">
          <InputGroupButton
            size="icon-xs"
            aria-label={t("common.actions.close")}
            onClick={() => {
              setValue("")
              emit("")
            }}
          >
            <XIcon />
          </InputGroupButton>
        </InputGroupAddon>
      )}
    </InputGroup>
  )
}

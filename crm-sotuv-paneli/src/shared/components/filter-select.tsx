"use client"

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/ui/select"

const ALL = "all"

export interface FilterSelectOption {
  value: string
  label: string
}

interface FilterSelectProps {
  label: string
  /** "Barchasi" bandi matni (tanlanmagan holat). */
  allLabel: string
  value: string | undefined
  options: FilterSelectOption[]
  onChange: (value: string | undefined) => void
  className?: string
}

/** Ro‘yxat filtri: "Nomi: qiymat" ko‘rinishidagi tanlov. Tanlanmagan — `undefined`. */
export function FilterSelect({ label, allLabel, value, options, onChange, className }: FilterSelectProps) {
  return (
    <Select value={value ?? ALL} onValueChange={(next) => onChange(next === ALL ? undefined : next)}>
      <SelectTrigger aria-label={label} className={className ?? "w-full sm:w-44"}>
        <span className="text-muted-foreground">{label}:</span>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>{allLabel}</SelectItem>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

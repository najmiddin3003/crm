"use client"

import { XIcon } from "lucide-react"

import { useT } from "@/i18n/client"
import { FilterSelect, type FilterSelectOption } from "@/shared/components/filter-select"
import { SearchInput } from "@/shared/components/search-input"
import { Button } from "@/shared/ui/button"

import { LEAD_SOURCES } from "../schemas"
import { LEAD_STAGES, type LeadListParams } from "../types"

export type LeadFilterPatch = Partial<Record<"search" | "source" | "manager" | "stage", string>>

interface LeadsToolbarProps {
  params: LeadListParams
  /** Direktor: menejer bo‘yicha filtr. */
  managers?: FilterSelectOption[]
  /** Bosqich filtri faqat ro‘yxat ko‘rinishida (doskada ustunlar o‘zi bosqich). */
  showStage: boolean
  onChange: (patch: LeadFilterPatch) => void
}

export function LeadsToolbar({ params, managers, showStage, onChange }: LeadsToolbarProps) {
  const t = useT()
  const all = t("sales.filters.all")
  const hasFilters = !!(params.search || params.source || params.managerId || (showStage && params.stage))

  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center">
      <SearchInput
        value={params.search ?? ""}
        placeholder={t("sales.searchPlaceholder")}
        onSearch={(search) => onChange({ search })}
        className="lg:max-w-sm"
      />
      <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap">
        {showStage && (
          <FilterSelect
            label={t("sales.filters.stage")}
            allLabel={all}
            value={params.stage}
            options={LEAD_STAGES.map((value) => ({ value, label: t(`enums.leadStage.${value}`) }))}
            onChange={(stage) => onChange({ stage })}
            className="w-full sm:w-52"
          />
        )}
        <FilterSelect
          label={t("sales.filters.source")}
          allLabel={all}
          value={params.source}
          options={LEAD_SOURCES.map((value) => ({ value, label: t(`enums.leadSource.${value}`) }))}
          onChange={(source) => onChange({ source })}
        />
        {managers && (
          <FilterSelect
            label={t("sales.filters.manager")}
            allLabel={all}
            value={params.managerId}
            options={managers}
            onChange={(manager) => onChange({ manager })}
            className="w-full sm:w-60"
          />
        )}
        {hasFilters && (
          <Button
            variant="ghost"
            onClick={() => onChange({ search: undefined, source: undefined, manager: undefined, stage: undefined })}
          >
            <XIcon />
            {t("sales.filters.clear")}
          </Button>
        )}
      </div>
    </div>
  )
}

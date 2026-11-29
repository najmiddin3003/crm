"use client"

import { XIcon } from "lucide-react"

import { useT } from "@/i18n/client"
import { FilterSelect as BaseFilterSelect } from "@/shared/components/filter-select"
import { SearchInput } from "@/shared/components/search-input"
import { Button } from "@/shared/ui/button"

import type { CenterFilterOptions, CenterListParams, CenterStatus, CrmStatus, ServiceState } from "../types"

const STATUSES: CenterStatus[] = ["active", "inactive"]
const SERVICE_STATES: ServiceState[] = ["active", "expiring", "expired"]
const CRM_STATUSES: CrmStatus[] = ["online", "degraded", "offline", "maintenance", "pending"]

export type CenterFilterPatch = Partial<Record<"search" | "status" | "service" | "city" | "crm" | "server", string>>

interface CentersToolbarProps {
  params: CenterListParams
  options: CenterFilterOptions | undefined
  showTechnical: boolean
  onChange: (patch: CenterFilterPatch) => void
}

function FilterSelect(props: Omit<React.ComponentProps<typeof BaseFilterSelect>, "allLabel">) {
  const t = useT()
  return <BaseFilterSelect {...props} allLabel={t("centers.filters.all")} />
}

export function CentersToolbar({ params, options, showTechnical, onChange }: CentersToolbarProps) {
  const t = useT()
  const hasFilters = !!(
    params.search ||
    params.status ||
    params.serviceState ||
    params.city ||
    params.crmStatus ||
    params.serverId
  )

  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center">
      <SearchInput
        value={params.search ?? ""}
        placeholder={t("centers.list.searchPlaceholder")}
        onSearch={(search) => onChange({ search })}
        className="lg:max-w-sm"
      />
      <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap">
        <FilterSelect
          label={t("centers.filters.status")}
          value={params.status}
          options={STATUSES.map((value) => ({ value, label: t(`enums.centerStatus.${value}`) }))}
          onChange={(status) => onChange({ status })}
        />
        <FilterSelect
          label={t("centers.filters.serviceState")}
          value={params.serviceState}
          options={SERVICE_STATES.map((value) => ({ value, label: t(`enums.serviceState.${value}`) }))}
          onChange={(service) => onChange({ service })}
          className="w-full sm:w-56"
        />
        <FilterSelect
          label={t("centers.filters.city")}
          value={params.city}
          options={(options?.cities ?? []).map((city) => ({ value: city, label: city }))}
          onChange={(city) => onChange({ city })}
        />
        {showTechnical && (
          <>
            <FilterSelect
              label={t("centers.filters.crmStatus")}
              value={params.crmStatus}
              options={CRM_STATUSES.map((value) => ({ value, label: t(`enums.crmStatus.${value}`) }))}
              onChange={(crm) => onChange({ crm })}
              className="w-full sm:w-52"
            />
            <FilterSelect
              label={t("centers.filters.server")}
              value={params.serverId}
              options={(options?.servers ?? []).map((server) => ({ value: server._id, label: server.name }))}
              onChange={(server) => onChange({ server })}
            />
          </>
        )}
        {hasFilters && (
          <Button
            variant="ghost"
            onClick={() =>
              onChange({ search: undefined, status: undefined, service: undefined, city: undefined, crm: undefined, server: undefined })
            }
          >
            <XIcon />
            {t("centers.filters.clear")}
          </Button>
        )}
      </div>
    </div>
  )
}

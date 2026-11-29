"use client"

import { useMutation } from "@tanstack/react-query"

import { useT } from "@/i18n/client"

import { exportCentersCsv } from "../lib/export-centers"
import type { CenterListParams } from "../types"

/** Joriy filtrlar bo‘yicha markazlar ro‘yxatini CSV qilib yuklab beradi. Natija — yozuvlar soni. */
export function useExportCenters() {
  const t = useT()
  return useMutation({
    mutationFn: (params: CenterListParams) => exportCentersCsv(params, t),
  })
}

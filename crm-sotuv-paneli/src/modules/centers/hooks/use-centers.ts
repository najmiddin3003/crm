import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { infrastructureKeys } from "@/modules/infrastructure/hooks/use-infrastructure"
import { services } from "@/services"
import type { ID } from "@/services/core/types"

import type {
  Center,
  CenterListParams,
  CenterStatus,
  CreateCenterInput,
  ServicePeriod,
  UpdateCenterInput,
  UpdateCenterTechnicalInput,
} from "../types"

export const centerKeys = {
  all: ["centers"] as const,
  lists: () => [...centerKeys.all, "list"] as const,
  list: (params: CenterListParams) => [...centerKeys.lists(), params] as const,
  detail: (id: ID) => [...centerKeys.all, "detail", id] as const,
  activity: (id: ID) => [...centerKeys.all, "activity", id] as const,
  stats: () => [...centerKeys.all, "stats"] as const,
  filterOptions: () => [...centerKeys.all, "filter-options"] as const,
}

export function useCenters(params: CenterListParams = {}, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: centerKeys.list(params),
    queryFn: () => services.centers.list(params),
    placeholderData: keepPreviousData,
    enabled: options.enabled,
  })
}

export function useCenter(id: ID | undefined) {
  return useQuery({
    queryKey: centerKeys.detail(id ?? ""),
    queryFn: () => services.centers.getById(id!),
    enabled: !!id,
  })
}

export function useCenterStats() {
  return useQuery({ queryKey: centerKeys.stats(), queryFn: () => services.centers.getStats() })
}

export function useCenterFilterOptions() {
  return useQuery({
    queryKey: centerKeys.filterOptions(),
    queryFn: () => services.centers.getFilterOptions(),
    staleTime: 5 * 60_000,
  })
}

export function useCenterActivity(id: ID | undefined) {
  return useQuery({
    queryKey: centerKeys.activity(id ?? ""),
    queryFn: () => services.centers.getActivity(id!),
    enabled: !!id,
  })
}

/** Markaz o‘zgargandan keyin tegishli keshlarni yangilaydi. */
function useOnCenterChanged() {
  const queryClient = useQueryClient()
  return (center: Center) => {
    queryClient.setQueryData(centerKeys.detail(center._id), center)
    void queryClient.invalidateQueries({ queryKey: centerKeys.lists() })
    void queryClient.invalidateQueries({ queryKey: centerKeys.stats() })
    void queryClient.invalidateQueries({ queryKey: centerKeys.activity(center._id) })
  }
}

export function useCreateCenter() {
  const queryClient = useQueryClient()
  const onChanged = useOnCenterChanged()
  return useMutation({
    mutationFn: (input: CreateCenterInput) => services.centers.create(input),
    onSuccess: (center) => {
      onChanged(center)
      // Yangi markaz uchun IT'ga sozlash vazifasi qo‘shiladi.
      void queryClient.invalidateQueries({ queryKey: infrastructureKeys.all })
    },
  })
}

export function useUpdateCenter() {
  const onChanged = useOnCenterChanged()
  return useMutation({
    mutationFn: ({ id, input }: { id: ID; input: UpdateCenterInput }) => services.centers.update(id, input),
    onSuccess: onChanged,
  })
}

export function useUpdateCenterService() {
  const onChanged = useOnCenterChanged()
  return useMutation({
    mutationFn: ({ id, service }: { id: ID; service: ServicePeriod }) => services.centers.updateService(id, service),
    onSuccess: onChanged,
  })
}

export function useUpdateCenterTechnical() {
  const queryClient = useQueryClient()
  const onChanged = useOnCenterChanged()
  return useMutation({
    mutationFn: ({ id, input }: { id: ID; input: UpdateCenterTechnicalInput }) =>
      services.centers.updateTechnical(id, input),
    onSuccess: (center) => {
      onChanged(center)
      void queryClient.invalidateQueries({ queryKey: infrastructureKeys.all })
    },
  })
}

export function useSetCenterStatus() {
  const onChanged = useOnCenterChanged()
  return useMutation({
    mutationFn: ({ id, status, reason }: { id: ID; status: CenterStatus; reason?: string }) =>
      services.centers.setStatus(id, status, reason),
    onSuccess: onChanged,
  })
}

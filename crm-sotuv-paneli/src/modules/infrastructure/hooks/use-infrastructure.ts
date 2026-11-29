import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { services } from "@/services"
import type { ID } from "@/services/core/types"

import type {
  DomainInput,
  DomainListParams,
  MetricRange,
  ServerInput,
  ServerListParams,
  TaskListParams,
  TaskStatus,
} from "../types"

export const infrastructureKeys = {
  all: ["infrastructure"] as const,
  overview: () => [...infrastructureKeys.all, "overview"] as const,
  servers: (params: ServerListParams) => [...infrastructureKeys.all, "servers", params] as const,
  server: (id: ID) => [...infrastructureKeys.all, "server", id] as const,
  metrics: (id: ID, range: MetricRange) => [...infrastructureKeys.all, "metrics", id, range] as const,
  domains: (params: DomainListParams) => [...infrastructureKeys.all, "domains", params] as const,
  tasks: (params: TaskListParams) => [...infrastructureKeys.all, "tasks", params] as const,
}

/** Monitoring ma’lumotlari shu oraliqda avtomatik yangilanadi. */
const MONITORING_REFRESH_MS = 60_000

export function useInfrastructureOverview() {
  return useQuery({
    queryKey: infrastructureKeys.overview(),
    queryFn: () => services.infrastructure.getOverview(),
    refetchInterval: MONITORING_REFRESH_MS,
  })
}

export function useServers(params: ServerListParams = {}) {
  return useQuery({
    queryKey: infrastructureKeys.servers(params),
    queryFn: () => services.infrastructure.listServers(params),
    placeholderData: keepPreviousData,
    refetchInterval: MONITORING_REFRESH_MS,
  })
}

export function useServer(id: ID | undefined) {
  return useQuery({
    queryKey: infrastructureKeys.server(id ?? ""),
    queryFn: () => services.infrastructure.getServer(id!),
    enabled: !!id,
  })
}

export function useServerMetrics(id: ID | undefined, range: MetricRange) {
  return useQuery({
    queryKey: infrastructureKeys.metrics(id ?? "", range),
    queryFn: () => services.infrastructure.getServerMetrics(id!, range),
    enabled: !!id,
    placeholderData: keepPreviousData,
    refetchInterval: MONITORING_REFRESH_MS,
  })
}

export function useDomains(params: DomainListParams = {}) {
  return useQuery({
    queryKey: infrastructureKeys.domains(params),
    queryFn: () => services.infrastructure.listDomains(params),
    placeholderData: keepPreviousData,
  })
}

export function useItTasks(params: TaskListParams = {}) {
  return useQuery({
    queryKey: infrastructureKeys.tasks(params),
    queryFn: () => services.infrastructure.listTasks(params),
    placeholderData: keepPreviousData,
  })
}

function useInvalidateInfrastructure() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: infrastructureKeys.all })
}

export function useCreateServer() {
  const invalidate = useInvalidateInfrastructure()
  return useMutation({
    mutationFn: (input: ServerInput) => services.infrastructure.createServer(input),
    onSuccess: invalidate,
  })
}

export function useUpdateServer() {
  const invalidate = useInvalidateInfrastructure()
  return useMutation({
    mutationFn: ({ id, input }: { id: ID; input: Partial<ServerInput> }) =>
      services.infrastructure.updateServer(id, input),
    onSuccess: invalidate,
  })
}

export function useUpdateDomain() {
  const invalidate = useInvalidateInfrastructure()
  return useMutation({
    mutationFn: ({ id, input }: { id: ID; input: DomainInput }) => services.infrastructure.updateDomain(id, input),
    onSuccess: invalidate,
  })
}

export function useSetTaskStatus() {
  const invalidate = useInvalidateInfrastructure()
  return useMutation({
    mutationFn: ({ id, status }: { id: ID; status: TaskStatus }) => services.infrastructure.setTaskStatus(id, status),
    onSuccess: invalidate,
  })
}

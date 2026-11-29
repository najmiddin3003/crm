import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { centerKeys } from "@/modules/centers/hooks/use-centers"
import { infrastructureKeys } from "@/modules/infrastructure/hooks/use-infrastructure"
import { services } from "@/services"
import type { ID, Paginated } from "@/services/core/types"

import type {
  AddLeadActivityInput,
  ConvertLeadInput,
  CreateLeadInput,
  Lead,
  LeadListParams,
  LeadStage,
  UpdateLeadInput,
} from "../types"

export const salesKeys = {
  all: ["sales"] as const,
  leads: () => [...salesKeys.all, "leads"] as const,
  leadList: (params: LeadListParams) => [...salesKeys.leads(), params] as const,
  lead: (id: ID) => [...salesKeys.all, "lead", id] as const,
  activities: (leadId: ID) => [...salesKeys.all, "activities", leadId] as const,
  stats: () => [...salesKeys.all, "stats"] as const,
  managerStats: () => [...salesKeys.all, "manager-stats"] as const,
}

export function useLeads(params: LeadListParams = {}, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: salesKeys.leadList(params),
    queryFn: () => services.sales.listLeads(params),
    placeholderData: keepPreviousData,
    enabled: options.enabled ?? true,
  })
}

export function useLead(id: ID | undefined) {
  return useQuery({
    queryKey: salesKeys.lead(id ?? ""),
    queryFn: () => services.sales.getLead(id!),
    enabled: !!id,
  })
}

export function useSalesStats() {
  return useQuery({ queryKey: salesKeys.stats(), queryFn: () => services.sales.getStats() })
}

/** Direktor: menejerlar natijalari. */
export function useManagerSalesStats(options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: salesKeys.managerStats(),
    queryFn: () => services.sales.getManagerStats(),
    enabled: options.enabled ?? true,
  })
}

export function useLeadActivities(leadId: ID | undefined) {
  return useQuery({
    queryKey: salesKeys.activities(leadId ?? ""),
    queryFn: () => services.sales.listActivities(leadId!),
    enabled: !!leadId,
  })
}

function useOnLeadChanged() {
  const queryClient = useQueryClient()
  return (lead: Lead) => {
    queryClient.setQueryData(salesKeys.lead(lead._id), lead)
    void queryClient.invalidateQueries({ queryKey: salesKeys.leads() })
    void queryClient.invalidateQueries({ queryKey: salesKeys.stats() })
    void queryClient.invalidateQueries({ queryKey: salesKeys.activities(lead._id) })
  }
}

export function useCreateLead() {
  const onChanged = useOnLeadChanged()
  return useMutation({
    mutationFn: (input: CreateLeadInput) => services.sales.createLead(input),
    onSuccess: onChanged,
  })
}

export function useUpdateLead() {
  const onChanged = useOnLeadChanged()
  return useMutation({
    mutationFn: ({ id, input }: { id: ID; input: UpdateLeadInput }) => services.sales.updateLead(id, input),
    onSuccess: onChanged,
  })
}

/**
 * Bosqichni o‘zgartirish — optimistik: karta darhol yangi ustunga o‘tadi (doskada sudrab tashlash
 * uchun muhim), xato bo‘lsa oldingi holat tiklanadi.
 */
export function useMoveLeadStage() {
  const queryClient = useQueryClient()
  const onChanged = useOnLeadChanged()
  return useMutation({
    mutationFn: ({ id, stage, lostReason }: { id: ID; stage: Exclude<LeadStage, "won">; lostReason?: string }) =>
      services.sales.moveStage(id, stage, lostReason),
    onMutate: async ({ id, stage, lostReason }) => {
      await queryClient.cancelQueries({ queryKey: salesKeys.leads() })
      const snapshot = queryClient.getQueriesData<Paginated<Lead>>({ queryKey: salesKeys.leads() })
      // Service bilan bir xil qoida: rad etilsa — sabab yoziladi va keyingi qadam olib tashlanadi.
      const patch = (lead: Lead): Lead =>
        stage === "lost"
          ? { ...lead, stage, lostReason: lostReason?.trim() ?? null, nextAction: null }
          : { ...lead, stage, lostReason: null }
      queryClient.setQueriesData<Paginated<Lead>>({ queryKey: salesKeys.leads() }, (page) =>
        page ? { ...page, items: page.items.map((lead) => (lead._id === id ? patch(lead) : lead)) } : page
      )
      return { snapshot }
    },
    onError: (_error, _variables, context) => {
      for (const [key, data] of context?.snapshot ?? []) queryClient.setQueryData(key, data)
    },
    onSuccess: onChanged,
  })
}

/** Lid sotildi → yangi markaz va IT vazifasi paydo bo‘ladi, shuning uchun ular ham yangilanadi. */
export function useConvertLead() {
  const queryClient = useQueryClient()
  const onChanged = useOnLeadChanged()
  return useMutation({
    mutationFn: ({ id, input }: { id: ID; input: ConvertLeadInput }) => services.sales.convertLead(id, input),
    onSuccess: ({ lead }) => {
      onChanged(lead)
      void queryClient.invalidateQueries({ queryKey: centerKeys.all })
      void queryClient.invalidateQueries({ queryKey: infrastructureKeys.all })
    },
  })
}

export function useAddLeadActivity() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ leadId, input }: { leadId: ID; input: AddLeadActivityInput }) =>
      services.sales.addActivity(leadId, input),
    onSuccess: (activity) => {
      void queryClient.invalidateQueries({ queryKey: salesKeys.activities(activity.leadId) })
    },
  })
}

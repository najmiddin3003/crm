import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { authKeys } from "@/modules/auth/hooks/use-auth"
import { services } from "@/services"
import type { ID } from "@/services/core/types"

import type { UserInput, UserListParams } from "../types"

export const userKeys = {
  all: ["users"] as const,
  list: (params: UserListParams) => [...userKeys.all, "list", params] as const,
  assignments: (id: ID) => [...userKeys.all, "assignments", id] as const,
  access: () => [...userKeys.all, "access"] as const,
  activity: (limit: number) => [...userKeys.all, "activity", limit] as const,
}

export function useUsers(params: UserListParams = {}, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: userKeys.list(params),
    queryFn: () => services.users.list(params),
    placeholderData: keepPreviousData,
    enabled: options.enabled ?? true,
  })
}

export function useUserAssignments(id: ID | undefined) {
  return useQuery({
    queryKey: userKeys.assignments(id ?? ""),
    queryFn: () => services.users.getAssignments(id!),
    enabled: !!id,
  })
}

export function useStaffAccess(options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: userKeys.access(),
    queryFn: () => services.users.getStaffAccess(),
    enabled: options.enabled ?? true,
  })
}

export function useStaffActivity(limit = 20) {
  return useQuery({ queryKey: userKeys.activity(limit), queryFn: () => services.users.listActivity(limit) })
}

/**
 * Xodim o‘zgarsa — ro‘yxat, tarix va boshqa modullardagi menejer nomlari yangilanadi.
 * Joriy sessiya ham qayta so‘raladi (masalan, huquq topshirilganda menyu o‘zgaradi).
 */
function useInvalidateUsers() {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: userKeys.all })
    void queryClient.invalidateQueries({ queryKey: authKeys.session() })
  }
}

export function useCreateUser() {
  const invalidate = useInvalidateUsers()
  return useMutation({ mutationFn: (input: UserInput) => services.users.create(input), onSuccess: invalidate })
}

export function useUpdateUser() {
  const invalidate = useInvalidateUsers()
  return useMutation({
    mutationFn: ({ id, input }: { id: ID; input: Partial<UserInput> }) => services.users.update(id, input),
    onSuccess: invalidate,
  })
}

/** O‘chirish yo‘q — faqat sabab bilan bloklash. */
export function useBlockUser() {
  const invalidate = useInvalidateUsers()
  return useMutation({
    mutationFn: ({ id, reason }: { id: ID; reason: string }) => services.users.block(id, reason),
    onSuccess: invalidate,
  })
}

export function useUnblockUser() {
  const invalidate = useInvalidateUsers()
  return useMutation({ mutationFn: (id: ID) => services.users.unblock(id), onSuccess: invalidate })
}

export function useGrantStaffAccess() {
  const invalidate = useInvalidateUsers()
  return useMutation({ mutationFn: (userId: ID) => services.users.grantStaffAccess(userId), onSuccess: invalidate })
}

export function useRevokeStaffAccess() {
  const invalidate = useInvalidateUsers()
  return useMutation({ mutationFn: () => services.users.revokeStaffAccess(), onSuccess: invalidate })
}

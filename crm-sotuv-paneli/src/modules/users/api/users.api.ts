/**
 * Xodimlar — real backend adapteri. Endpoint'lar docs/API.md → "Xodimlar".
 */
import { http, seg } from "@/services/core/http"
import type { Paginated } from "@/services/core/types"

import type { StaffAccess, StaffActivity, User, UserAssignments } from "../types"
import type { UsersService } from "./users.service"

export const usersApiService: UsersService = {
  list: (params = {}) => http.get<Paginated<User>>("/users", { ...params }),
  getById: (id) => http.get<User>(`/users/${seg(id)}`),
  create: (input) => http.post<User>("/users", input),
  update: (id, input) => http.patch<User>(`/users/${seg(id)}`, input),
  block: (id, reason) => http.post<User>(`/users/${seg(id)}/block`, { reason }),
  unblock: (id) => http.post<User>(`/users/${seg(id)}/unblock`),
  getAssignments: (id) => http.get<UserAssignments>(`/users/${seg(id)}/assignments`),

  getStaffAccess: () => http.get<StaffAccess>("/staff-access"),
  grantStaffAccess: (userId) => http.put<StaffAccess>("/staff-access", { userId }),
  revokeStaffAccess: () => http.delete<StaffAccess>("/staff-access"),

  listActivity: (limit = 20) => http.get<StaffActivity[]>("/users/activity", { limit }),
}

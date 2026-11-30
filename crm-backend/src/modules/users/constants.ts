/** Xodimlar — panel tiplari bilan bir xil (crm-sotuv-paneli/src/modules/users/types.ts). */

export const STAFF_ACTIVITY_KINDS = [
  "created",
  "updated",
  "role_changed",
  "blocked",
  "unblocked",
  "access_granted",
  "access_revoked",
] as const
export type StaffActivityKind = (typeof STAFF_ACTIVITY_KINDS)[number]

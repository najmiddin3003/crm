import type { ID, Paginated } from "@/services/core/types"

import type {
  Center,
  CenterActivity,
  CenterFilterOptions,
  CenterListParams,
  CenterStats,
  CenterStatus,
  CreateCenterInput,
  ServicePeriod,
  UpdateCenterInput,
  UpdateCenterTechnicalInput,
} from "../types"

/**
 * Markazlar service shartnomasi (contract).
 * Mock: `centers.mock.ts`. Real API ulanganda shu interfeysni amalga oshiruvchi
 * yangi implementatsiya yoziladi va `src/services/index.ts` da ulanadi.
 *
 * Ruxsatlar (backend ham shunday tekshirishi kerak):
 * - list/getById/getStats: `centers:view:all` yoki `centers:view:own` (faqat o‘ziniki)
 * - create: `centers:create` · update: `centers:edit:own`
 * - updateService: `centers:service:manage` (istalgan markaz) yoki `centers:edit:own` (o‘ziniki)
 * - updateTechnical: `centers:technical:manage` · setStatus: `centers:toggle-status`
 *   (noaktiv qilishda `reason` majburiy)
 */
export interface CentersService {
  list(params?: CenterListParams): Promise<Paginated<Center>>
  getById(id: ID): Promise<Center>
  getStats(): Promise<CenterStats>
  getFilterOptions(): Promise<CenterFilterOptions>
  getActivity(id: ID): Promise<CenterActivity[]>
  create(input: CreateCenterInput): Promise<Center>
  update(id: ID, input: UpdateCenterInput): Promise<Center>
  /** Xizmat muddatini o‘zgartirish/uzaytirish. */
  updateService(id: ID, service: ServicePeriod): Promise<Center>
  updateTechnical(id: ID, input: UpdateCenterTechnicalInput): Promise<Center>
  setStatus(id: ID, status: CenterStatus, reason?: string): Promise<Center>
}

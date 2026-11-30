/**
 * Service registry — barcha ma’lumotlar faqat shu yerdan olinadi.
 *
 * Komponentlar service'larni to‘g‘ridan-to‘g‘ri chaqirmaydi, modul hook'lari orqali
 * ishlaydi (masalan, `useCenters()`). Shuning uchun backend ulanganda sahifalar o‘zgarmaydi.
 *
 * REAL API ULASH (loyiha egasi tomonidan) — batafsil: docs/API.md
 *   1. `.env.local`: `NEXT_PUBLIC_DATA_SOURCE=api` va `NEXT_PUBLIC_API_URL=<backend manzili>`.
 *   2. Har bir modul uchun adapter yozing (`src/modules/<modul>/api/<modul>.api.ts`), masalan
 *      tayyor namunalar: `auth.api.ts`, `centers.api.ts` (HTTP mijoz — `services/core/http.ts`).
 *   3. Quyidagi `createApiServices()` ichida ularni ulang. Hali yozilmagan modul chaqirilsa —
 *      tushunarli xato qaytadi, qolgan modullar ishlayveradi (bosqichma-bosqich ulash mumkin).
 *   Ruxsatlar backend'da `src/config/rbac.ts` dagi jadval bo‘yicha tekshirilishi shart.
 */
import { env } from "@/config/env"
import { authApiService } from "@/modules/auth/api/auth.api"
import { authMockService } from "@/modules/auth/api/auth.mock"
import type { AuthService } from "@/modules/auth/api/auth.service"
import { centersApiService } from "@/modules/centers/api/centers.api"
import { centersMockService } from "@/modules/centers/api/centers.mock"
import type { CentersService } from "@/modules/centers/api/centers.service"
import { financeApiService } from "@/modules/finance/api/finance.api"
import { financeMockService } from "@/modules/finance/api/finance.mock"
import type { FinanceService } from "@/modules/finance/api/finance.service"
import { infrastructureApiService } from "@/modules/infrastructure/api/infrastructure.api"
import { infrastructureMockService } from "@/modules/infrastructure/api/infrastructure.mock"
import { notificationsMockService } from "@/modules/notifications/api/notifications.mock"
import type { NotificationsService } from "@/modules/notifications/api/notifications.service"
import type { InfrastructureService } from "@/modules/infrastructure/api/infrastructure.service"
import { salesApiService } from "@/modules/sales/api/sales.api"
import { salesMockService } from "@/modules/sales/api/sales.mock"
import type { SalesService } from "@/modules/sales/api/sales.service"
import { settingsMockService } from "@/modules/settings/api/settings.mock"
import type { SettingsService } from "@/modules/settings/api/settings.service"
import { usersApiService } from "@/modules/users/api/users.api"
import { usersMockService } from "@/modules/users/api/users.mock"
import type { UsersService } from "@/modules/users/api/users.service"

import { AppError } from "./core/errors"

export interface Services {
  auth: AuthService
  centers: CentersService
  infrastructure: InfrastructureService
  sales: SalesService
  finance: FinanceService
  users: UsersService
  notifications: NotificationsService
  settings: SettingsService
}

function createMockServices(): Services {
  return {
    auth: authMockService,
    centers: centersMockService,
    infrastructure: infrastructureMockService,
    sales: salesMockService,
    finance: financeMockService,
    users: usersMockService,
    notifications: notificationsMockService,
    settings: settingsMockService,
  }
}

/**
 * Hali adapteri yozilmagan modul: har qanday metod chaqirilsa — aniq xabar bilan rad etiladi
 * (sahifada "Tarmoq xatosi" holati ko‘rinadi), ilovaning qolgan qismi ishlayveradi.
 */
function notConnected<T extends object>(moduleName: string): T {
  return new Proxy({} as T, {
    get(_target, property) {
      // Ixtiyoriy demo metodi API rejimida bo‘lmaydi; `then` — Promise deb o‘ylanmasligi uchun.
      if (property === "then" || property === "resetDemoData") return undefined
      return () =>
        Promise.reject(
          new AppError(
            "network",
            `[services] ${moduleName}.${String(property)}: API adapteri hali yozilmagan ` +
              `(src/modules/${moduleName}/api/${moduleName}.api.ts, docs/API.md).`
          )
        )
    },
  })
}

function createApiServices(): Services {
  return {
    auth: authApiService,
    centers: centersApiService,
    infrastructure: infrastructureApiService,
    sales: salesApiService,
    finance: financeApiService,
    users: usersApiService,
    notifications: notConnected<NotificationsService>("notifications"),
    settings: notConnected<SettingsService>("settings"),
  }
}

export const services: Services = env.dataSource === "api" ? createApiServices() : createMockServices()

export { AppError, isAppError, getErrorCode, type AppErrorCode } from "./core/errors"
export type { ID, ISODateString, ListParams, Paginated, DateRange } from "./core/types"

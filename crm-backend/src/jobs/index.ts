/**
 * Fon ishlari ro'yxati (`JOBS_ENABLED=true` bo'lganda server.ts ishga tushiradi).
 * Tekshiruvlar bazadagi holatni yangilaydi — panel bildirishnomalari va Telegram xabarlari shundan.
 */
import { markSilentServersOffline } from "../modules/monitoring/agent.ts"
import { checkCrms } from "../modules/monitoring/crm-check.ts"
import { checkDomains } from "../modules/monitoring/domain-check.ts"
import type { Probes } from "../modules/monitoring/probes.ts"
import type { TelegramClient } from "../modules/settings/telegram-client.ts"
import { dispatchTelegramNotifications } from "../modules/settings/telegram-notify.ts"
import type { Job } from "./scheduler.ts"

export interface JobDeps {
  probes: Probes
  telegram: TelegramClient
  encryptionKey?: Buffer
  panelUrl?: string
}

const MINUTE = 60_000

export function createJobs(deps: JobDeps): Job[] {
  return [
    { name: "server-heartbeat", intervalMs: MINUTE, run: (now) => markSilentServersOffline(now) },
    { name: "crm-check", intervalMs: 5 * MINUTE, run: (now) => checkCrms(deps.probes, now) },
    { name: "domain-check", intervalMs: 6 * 60 * MINUTE, leaseMs: 30 * MINUTE, run: (now) => checkDomains(deps.probes, now) },
    { name: "telegram-notify", intervalMs: 5 * MINUTE, run: (now) => dispatchTelegramNotifications(deps, now) },
  ]
}

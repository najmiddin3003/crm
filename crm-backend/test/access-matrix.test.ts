/**
 * Ruxsatlar matritsasi: har bir endpoint × (kirmagan, direktor, IT, sotuv); oxirida — topshirilgan huquq.
 *
 * Kutilgan natija `src/config/rbac.ts` dan hisoblanadi: ruxsat yo'q — 403, kirmagan — 401,
 * ruxsat bor — 401/403 emas. Ruxsati bor rol uchun so'rov ma'lumotni o'zgartirmaydi: ID —
 * mavjud bo'lmagan yozuv, tana — bo'sh (validatsiya xatosi).
 *
 * Ilovadagi barcha yo'llar shu ro'yxatda bo'lishi shart — yangi endpoint qo'shilsa, test uni
 * matritsaga qo'shishni talab qiladi (himoyasiz yo'l tasodifan qolib ketmaydi).
 */
import assert from "node:assert/strict"
import { after, before, describe, it } from "node:test"
import { fileURLToPath } from "node:url"

import type { Express } from "express"

import { createApp } from "../src/app.ts"
import { resolvePermissions, type Permission } from "../src/config/rbac.ts"
import { connectMongo, disconnectMongo } from "../src/db/mongo.ts"
import { loadDemoData, seedDatabase } from "../src/db/seed.ts"
import type { TelegramClient } from "../src/modules/settings/telegram-client.ts"
import { apiClient } from "./helpers/api.ts"
import { startTestMongo, type TestMongo } from "./helpers/mongo.ts"
import { listen, silentLogger, type TestServer } from "./helpers/server.ts"

const DEMO_DIR = fileURLToPath(new URL("../../crm-sotuv-paneli/demo-data", import.meta.url))
const MISSING_ID = "6a0000000000000000000000"
const IT_ID = "65a000000000000000000002"

/** Tashqariga so'rov ketmaydi. */
const offlineTelegram: TelegramClient = {
  getBotUsername: async () => null,
  sendMessage: async () => false,
}

/** `null` — ochiq (kirish shart emas), `"auth"` — faqat kirgan bo'lishi kerak. */
type Rule = null | "auth" | [Permission, ...Permission[]]

interface Endpoint {
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"
  path: string
  rule: Rule
}

const CENTERS_VIEW: Rule = ["centers:view:all", "centers:view:own"]
const LEADS_VIEW: Rule = ["leads:view:all", "leads:view:own"]

const ep = (method: Endpoint["method"], path: string, rule: Rule): Endpoint => ({ method, path, rule })

const ENDPOINTS: Endpoint[] = [
  ep("GET", "/api/health", null),
  ep("POST", "/api/auth/login", null),
  ep("POST", "/api/auth/logout", null),
  ep("GET", "/api/auth/me", "auth"),

  ep("GET", "/api/centers", CENTERS_VIEW),
  ep("GET", "/api/centers/stats", CENTERS_VIEW),
  ep("GET", "/api/centers/filter-options", CENTERS_VIEW),
  ep("GET", "/api/centers/:id", CENTERS_VIEW),
  ep("GET", "/api/centers/:id/activity", CENTERS_VIEW),
  ep("POST", "/api/centers", ["centers:create"]),
  ep("PATCH", "/api/centers/:id", ["centers:edit:own"]),
  ep("PUT", "/api/centers/:id/service", ["centers:service:manage", "centers:edit:own"]),
  ep("PATCH", "/api/centers/:id/technical", ["centers:technical:manage"]),
  ep("POST", "/api/centers/:id/status", ["centers:toggle-status"]),

  ep("GET", "/api/leads", LEADS_VIEW),
  ep("GET", "/api/leads/stats", LEADS_VIEW),
  ep("GET", "/api/leads/manager-stats", ["leads:view:all"]),
  ep("GET", "/api/leads/:id", LEADS_VIEW),
  ep("POST", "/api/leads", ["leads:manage:own"]),
  ep("PATCH", "/api/leads/:id", ["leads:manage:own"]),
  ep("POST", "/api/leads/:id/stage", ["leads:manage:own"]),
  ep("POST", "/api/leads/:id/convert", ["leads:manage:own"]),
  ep("GET", "/api/leads/:id/activities", LEADS_VIEW),
  ep("POST", "/api/leads/:id/activities", ["leads:manage:own"]),

  ep("GET", "/api/infrastructure/overview", ["infrastructure:view"]),
  ep("GET", "/api/servers", ["infrastructure:view"]),
  ep("POST", "/api/servers", ["infrastructure:manage"]),
  ep("GET", "/api/servers/:id", ["infrastructure:view"]),
  ep("PATCH", "/api/servers/:id", ["infrastructure:manage"]),
  ep("GET", "/api/servers/:id/metrics", ["infrastructure:view"]),
  ep("GET", "/api/domains", ["infrastructure:view"]),
  ep("PATCH", "/api/domains/:id", ["infrastructure:manage"]),
  ep("GET", "/api/it-tasks", ["infrastructure:view"]),
  ep("POST", "/api/it-tasks/:id/status", ["infrastructure:manage"]),

  ep("GET", "/api/finance/summary", ["finance:view"]),
  ep("GET", "/api/finance/monthly", ["finance:view"]),
  ep("GET", "/api/finance/breakdown", ["finance:view"]),
  ep("GET", "/api/transactions", ["finance:view"]),
  ep("GET", "/api/transactions/totals", ["finance:view"]),
  ep("GET", "/api/transactions/:id", ["finance:view"]),
  ep("POST", "/api/transactions", ["finance:manage"]),
  ep("PUT", "/api/transactions/:id", ["finance:manage"]),
  ep("POST", "/api/transactions/:id/cancel", ["finance:manage"]),

  ep("GET", "/api/users", ["users:manage"]),
  ep("GET", "/api/users/activity", ["users:manage"]),
  ep("GET", "/api/users/:id", ["users:manage"]),
  ep("GET", "/api/users/:id/assignments", ["users:manage"]),
  ep("POST", "/api/users", ["users:manage"]),
  ep("PATCH", "/api/users/:id", ["users:manage"]),
  ep("POST", "/api/users/:id/block", ["users:manage"]),
  ep("POST", "/api/users/:id/unblock", ["users:manage"]),
  ep("GET", "/api/staff-access", ["users:manage", "users:delegate"]),
  ep("PUT", "/api/staff-access", ["users:delegate"]),
  ep("DELETE", "/api/staff-access", ["users:delegate"]),

  // Agent — sessiya emas, o'z kaliti (Authorization: Bearer) bilan; alohida testlarda.
  ep("POST", "/api/agent/metrics", null),

  ep("GET", "/api/notifications", "auth"),
  ep("POST", "/api/notifications/read", "auth"),
  ep("POST", "/api/notifications/read-all", "auth"),

  ep("GET", "/api/settings/telegram", ["settings:manage"]),
  ep("POST", "/api/settings/telegram/connect", ["settings:manage"]),
  ep("DELETE", "/api/settings/telegram", ["settings:manage"]),
  ep("POST", "/api/settings/telegram/chats", ["settings:manage"]),
  ep("PATCH", "/api/settings/telegram/chats/:id", ["settings:manage"]),
  ep("DELETE", "/api/settings/telegram/chats/:id", ["settings:manage"]),
  ep("POST", "/api/settings/telegram/test", ["settings:manage"]),
  ep("GET", "/api/settings/system", ["settings:manage"]),
]

/** Express 5 marshrutlari: `/api` ostidagi barcha (metod, yo'l) juftliklari. */
function registeredRoutes(app: Express): string[] {
  const result: string[] = []
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const walk = (stack: any[], prefix: string) => {
    for (const layer of stack) {
      const raw = typeof layer.rawPath === "string" ? layer.rawPath : ""
      if (layer.route) {
        const full = `${prefix}${layer.route.path === "/" ? "" : layer.route.path}` || "/"
        for (const method of Object.keys(layer.route.methods)) result.push(`${method.toUpperCase()} ${full}`)
      } else if (Array.isArray(layer.handle?.stack)) {
        walk(layer.handle.stack, layer.slash || raw === "/" ? prefix : `${prefix}${raw}`)
      }
    }
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  walk((app as any).router.stack, "")
  return result.sort()
}

interface Actor {
  name: string
  token: string | null
  permissions: readonly Permission[]
}

let mongo: TestMongo
let server: TestServer
let app: Express
let api: ReturnType<typeof apiClient>
const actors: Actor[] = []

/** Kutilgan holat: ruxsat bor-yo'qligi. */
function allowed(rule: Rule, actor: Actor): boolean {
  if (rule === null) return true
  if (actor.token === null) return false
  if (rule === "auth") return true
  return rule.some((permission) => actor.permissions.includes(permission))
}

before(async () => {
  mongo = await startTestMongo()
  await connectMongo({ uri: mongo.uri, dbName: "crm_access_test", logger: silentLogger, autoIndex: true })
  await seedDatabase(loadDemoData(DEMO_DIR))
  app = createApp({ logger: silentLogger, checkDb: async () => true, telegram: offlineTelegram })
  server = await listen(app)
  api = apiClient(server.url)

  actors.push(
    { name: "kirmagan", token: null, permissions: [] },
    { name: "direktor", token: await api.loginAs("direktor@demo.test"), permissions: resolvePermissions("director") },
    { name: "IT", token: await api.loginAs("it@demo.test"), permissions: resolvePermissions("it") },
    { name: "sotuv", token: await api.loginAs("sotuv1@demo.test"), permissions: resolvePermissions("sales") }
  )
})

after(async () => {
  await server?.close()
  await disconnectMongo()
  await mongo?.stop()
})

describe("ruxsatlar matritsasi", () => {
  it("ilovadagi har bir yo'l matritsada bor (va aksincha)", () => {
    const expected = ENDPOINTS.map((item) => `${item.method} ${item.path}`).sort()
    assert.deepEqual(registeredRoutes(app), expected)
  })

  for (const endpoint of ENDPOINTS) {
    if (endpoint.rule === null) continue
    it(`${endpoint.method} ${endpoint.path}`, async () => {
      const path = endpoint.path.replace(":id", MISSING_ID)
      const body = endpoint.method === "GET" || endpoint.method === "DELETE" ? undefined : {}
      const failures: string[] = []
      for (const actor of actors) {
        const reply = await api.call(endpoint.method, path, { token: actor.token, body })
        const expectAllowed = allowed(endpoint.rule, actor)
        const denied = reply.status === 401 || reply.status === 403
        const expectedDenied = actor.token === null ? 401 : 403
        if (expectAllowed && denied) failures.push(`${actor.name}: ${reply.status}, ruxsat bo'lishi kerak edi`)
        if (!expectAllowed && reply.status !== expectedDenied) {
          failures.push(`${actor.name}: ${reply.status}, ${expectedDenied} kutilgan edi`)
        }
        if (reply.status >= 500) failures.push(`${actor.name}: ${reply.status} (server xatosi)`)
      }
      assert.deepEqual(failures, [])
    })
  }

  it("topshirilgan huquq: IT xodimlarni boshqaradi, topshira olmaydi; qaytarib olinsa — darhol 403", async () => {
    const [, director, it] = actors as [Actor, Actor, Actor]
    const delegated: Actor = { ...it, name: "IT (topshirilgan)", permissions: resolvePermissions("it", ["users:manage"]) }
    const usersEndpoints = ENDPOINTS.filter((item) => Array.isArray(item.rule) && item.rule.some((p) => p.startsWith("users:")))
    assert.ok(usersEndpoints.length > 5)

    const check = async (actor: Actor) => {
      const failures: string[] = []
      for (const endpoint of usersEndpoints) {
        const reply = await api.call(endpoint.method, endpoint.path.replace(":id", MISSING_ID), {
          token: actor.token,
          body: endpoint.method === "GET" || endpoint.method === "DELETE" ? undefined : {},
        })
        const denied = reply.status === 401 || reply.status === 403
        if (allowed(endpoint.rule, actor) === denied) failures.push(`${endpoint.method} ${endpoint.path}: ${reply.status}`)
      }
      return failures
    }

    const grant = await api.call("PUT", "/api/staff-access", { token: director.token, body: { userId: IT_ID } })
    assert.equal(grant.status, 200)
    assert.deepEqual(await check(delegated), [])

    assert.equal((await api.call("DELETE", "/api/staff-access", { token: director.token })).status, 200)
    assert.deepEqual(await check(it), [])
    assert.equal((await api.call("GET", "/api/users", { token: it.token })).status, 403)
  })
})

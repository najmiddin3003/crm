/**
 * Bildirishnomalar API — haqiqiy MongoDB va demo ma'lumotlar bilan.
 * Bildirishnomalar joriy sanaga bog'liq, shuning uchun avval demo holat "tinch" qilinadi
 * (muddatlar uzoqda, serverlar ishlayapti), keyin har bir test o'zi kerakli hodisani yaratadi.
 */
import assert from "node:assert/strict"
import { after, before, describe, it } from "node:test"
import { fileURLToPath } from "node:url"

import { createApp } from "../src/app.ts"
import { connectMongo, disconnectMongo } from "../src/db/mongo.ts"
import { loadDemoData, seedDatabase } from "../src/db/seed.ts"
import { DAY_MS } from "../src/lib/datetime.ts"
import { Center } from "../src/modules/centers/center.model.ts"
import { Domain } from "../src/modules/infrastructure/domain.model.ts"
import { ItTask } from "../src/modules/infrastructure/it-task.model.ts"
import { Server } from "../src/modules/infrastructure/server.model.ts"
import { NotificationRead } from "../src/modules/notifications/notification-read.model.ts"
import { OPEN_LEAD_STAGES } from "../src/modules/sales/constants.ts"
import { Lead } from "../src/modules/sales/lead.model.ts"
import { apiClient } from "./helpers/api.ts"
import { startTestMongo, type TestMongo } from "./helpers/mongo.ts"
import { listen, silentLogger, type TestServer } from "./helpers/server.ts"

const DEMO_DIR = fileURLToPath(new URL("../../crm-sotuv-paneli/demo-data", import.meta.url))

const SALES1_ID = "65a000000000000000000003"
const SALES3_ID = "65a000000000000000000005"

type Json = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any
type Role = "director" | "it" | "sales1" | "sales3"

let mongo: TestMongo
let server: TestServer
let api: ReturnType<typeof apiClient>
const tokens: Record<Role, string> = { director: "", it: "", sales1: "", sales3: "" }

/** Testlar yaratadigan hodisalar. */
const ids = { expiring: "", expired: "", crmDown: "", server: "", domain: "", lead: "" }

const list = async (role: Role) => {
  const reply = await api.call<Json>("GET", "/api/notifications", { token: tokens[role] })
  assert.equal(reply.status, 200)
  return reply.body as { items: Json[]; unreadCount: number }
}
const kindsOf = (items: Json[]) => items.map((item) => item.kind).sort()
const days = (count: number) => new Date(Date.now() + count * DAY_MS)

before(async () => {
  mongo = await startTestMongo()
  await connectMongo({ uri: mongo.uri, dbName: "crm_notifications_test", logger: silentLogger, autoIndex: true })
  await seedDatabase(loadDemoData(DEMO_DIR))
  server = await listen(createApp({ logger: silentLogger, checkDb: async () => true }))
  api = apiClient(server.url)
  tokens.director = await api.loginAs("direktor@demo.test")
  tokens.it = await api.loginAs("it@demo.test")
  tokens.sales1 = await api.loginAs("sotuv1@demo.test")
  tokens.sales3 = await api.loginAs("sotuv3@demo.test")

  // Tinch holat: hech qanday bildirishnoma yo'q.
  await Center.updateMany({}, { $set: { "service.endDate": days(365), "technical.crmStatus": "online" } })
  await Server.updateMany({}, { $set: { status: "online" } })
  await Domain.updateMany({}, { $set: { expiresAt: days(365), dnsStatus: "ok", "ssl.expiresAt": days(365) } })
  await ItTask.updateMany({ type: "setup" }, { $set: { status: "done" } })
  await Lead.updateMany({ nextAction: { $ne: null } }, { $set: { "nextAction.dueAt": days(10) } })

  // Hodisalar.
  const bilimPlus = (await Center.findOne({ name: "Bilim Plus" }).lean())!
  const ilmNuri = (await Center.findOne({ name: "Ilm Nuri" }).lean())!
  const zukko = (await Center.findOne({ name: "Zukko Akademiya" }).lean())!
  assert.equal(bilimPlus.managerId?.toHexString(), SALES1_ID)
  assert.equal(ilmNuri.managerId?.toHexString(), SALES3_ID)
  ids.expiring = bilimPlus._id.toHexString()
  ids.expired = ilmNuri._id.toHexString()
  ids.crmDown = zukko._id.toHexString()
  await Center.updateOne({ _id: bilimPlus._id }, { $set: { "service.endDate": days(5) } })
  await Center.updateOne({ _id: ilmNuri._id }, { $set: { "service.endDate": days(-2) } })
  await Center.updateOne({ _id: zukko._id }, { $set: { "technical.crmStatus": "offline" } })

  const hel = (await Server.findOne({ name: "vps-hel-01" }).lean())!
  ids.server = hel._id.toHexString()
  await Server.updateOne({ _id: hel._id }, { $set: { status: "offline" } })

  const domain = (await Domain.findOne({ name: "zukko.test" }).lean())!
  ids.domain = domain._id.toHexString()
  await Domain.updateOne({ _id: domain._id }, { $set: { dnsStatus: "error" } })

  const lead = await Lead.findOneAndUpdate(
    { managerId: SALES1_ID, stage: { $in: OPEN_LEAD_STAGES } },
    { $set: { nextAction: { text: "Qayta qo'ng'iroq", dueAt: days(-2) } } },
    { returnDocument: "after" }
  ).lean()
  ids.lead = lead!._id.toHexString()
})

after(async () => {
  await server?.close()
  await disconnectMongo()
  await mongo?.stop()
})

describe("ro'yxat — har kim faqat o'z doirasini ko'radi", () => {
  it("kirmagan — 401", async () => {
    assert.equal((await api.call("GET", "/api/notifications")).status, 401)
    assert.equal((await api.call("POST", "/api/notifications/read-all")).status, 401)
  })

  it("direktor: barcha markazlar muddati va CRM holati; server va lidlar yo'q", async () => {
    const { items, unreadCount } = await list("director")
    assert.deepEqual(kindsOf(items), ["crm_down", "service_expired", "service_expiring"])
    assert.equal(unreadCount, 3)
    // Avval muhimlari.
    assert.deepEqual(
      items.map((item) => item.severity),
      ["critical", "critical", "warning"]
    )
    const expiring = items.find((item) => item.kind === "service_expiring")!
    assert.equal(expiring.href, `/centers/${ids.expiring}`)
    assert.deepEqual(expiring.params, { center: "Bilim Plus", days: "5" })
    assert.equal(expiring.read, false)
    assert.match(expiring.id, new RegExp(`^service_expiring:${ids.expiring}:\\d{4}-\\d{2}-\\d{2}$`))
  })

  it("IT: server va domen; markaz muddati va crm_down yo'q (serverlar bo'yicha oladi)", async () => {
    const { items } = await list("it")
    assert.deepEqual(kindsOf(items), ["dns_error", "server_offline"])
    const offline = items.find((item) => item.kind === "server_offline")!
    assert.equal(offline.href, `/infrastructure/servers/${ids.server}`)
    assert.deepEqual(offline.params, { server: "vps-hel-01" })
    const dns = items.find((item) => item.kind === "dns_error")!
    assert.equal(dns.href, "/infrastructure/domains?search=zukko.test")
  })

  it("sotuv: faqat o'z markazlari va o'z lidlari", async () => {
    const sales1 = await list("sales1")
    assert.deepEqual(kindsOf(sales1.items), ["lead_overdue", "service_expiring"])
    const lead = sales1.items.find((item) => item.kind === "lead_overdue")!
    assert.equal(lead.href, `/sales/leads/${ids.lead}`)
    assert.equal(lead.params.action, "Qayta qo'ng'iroq")

    const sales3 = await list("sales3")
    assert.deepEqual(kindsOf(sales3.items), ["service_expired"])
    assert.equal(sales3.items[0]!.href, `/centers/${ids.expired}`)
  })

  it("noaktiv markaz muddati haqida xabar yo'q", async () => {
    await Center.updateOne({ _id: ids.expired }, { $set: { status: "inactive" } })
    try {
      assert.deepEqual(kindsOf((await list("sales3")).items), [])
    } finally {
      await Center.updateOne({ _id: ids.expired }, { $set: { status: "active" } })
    }
  })
})

describe("o'qilgan holati", () => {
  it("bittasini o'qish — faqat shu xodimda o'qilgan bo'ladi", async () => {
    const before = await list("sales1")
    const target = before.items.find((item) => item.kind === "service_expiring")!
    const reply = await api.call("POST", "/api/notifications/read", { token: tokens.sales1, body: { ids: [target.id] } })
    assert.equal(reply.status, 204)

    const after = await list("sales1")
    assert.equal(after.unreadCount, before.unreadCount - 1)
    assert.equal(after.items.find((item) => item.id === target.id)!.read, true)

    // Direktorda xuddi shu bildirishnoma o'qilmagan.
    const director = await list("director")
    assert.equal(director.items.find((item) => item.id === target.id)!.read, false)
  })

  it("mavjud bo'lmagan va boshqa xodimning ID'lari saqlanmaydi", async () => {
    const foreign = (await list("it")).items[0]!.id
    const reply = await api.call("POST", "/api/notifications/read", {
      token: tokens.sales1,
      body: { ids: ["service_expiring:000000000000000000000000:2020-01-01", foreign] },
    })
    assert.equal(reply.status, 204)
    const record = (await NotificationRead.findById(SALES1_ID).lean())!
    assert.equal(record.ids.length, 1)
    assert.match(record.ids[0]!, /^service_expiring:/)
  })

  it("hammasini o'qish; yangi hodisa — yana o'qilmagan", async () => {
    assert.equal((await api.call("POST", "/api/notifications/read-all", { token: tokens.sales1 })).status, 204)
    assert.equal((await list("sales1")).unreadCount, 0)

    const another = (await Center.findOne({ name: "Kelajak Avlodi" }).lean())!
    await Center.updateOne({ _id: another._id }, { $set: { "service.endDate": days(-1) } })
    const { items, unreadCount } = await list("sales1")
    assert.equal(unreadCount, 1)
    assert.equal(items.find((item) => !item.read)!.href, `/centers/${another._id.toHexString()}`)
  })

  it("hal bo'lgan hodisa ro'yxatdan va saqlangan ID'lardan chiqib ketadi", async () => {
    await Lead.updateOne({ _id: ids.lead }, { $set: { "nextAction.dueAt": days(3) } })
    const { items } = await list("sales1")
    assert.ok(!items.some((item) => item.kind === "lead_overdue"))

    await api.call("POST", "/api/notifications/read-all", { token: tokens.sales1 })
    const record = (await NotificationRead.findById(SALES1_ID).lean())!
    assert.ok(!record.ids.some((id) => id.startsWith("lead_overdue:")))
    assert.equal(record.ids.length, items.length)
  })

  it("noto'g'ri tana — 400", async () => {
    const bad = [{}, { ids: "abc" }, { ids: [""] }, { ids: ["x".repeat(121)] }, { ids: Array(501).fill("a") }]
    for (const body of bad) {
      const reply = await api.call<Json>("POST", "/api/notifications/read", { token: tokens.sales1, body })
      assert.equal(reply.status, 400, JSON.stringify(body).slice(0, 40))
      assert.equal(reply.body.code, "validation")
    }
  })
})

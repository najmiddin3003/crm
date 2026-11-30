/**
 * Fon ishlari: rejalashtiruvchi qulfi, CRM / DNS / SSL tekshiruvlari, server agenti va
 * Telegram'ga xabar yuborish. Tashqi tekshiruvlar va Telegram — soxta (tarmoqqa chiqilmaydi).
 */
import assert from "node:assert/strict"
import { randomBytes } from "node:crypto"
import { after, before, beforeEach, describe, it } from "node:test"
import { fileURLToPath } from "node:url"

import { createApp } from "../src/app.ts"
import { connectMongo, disconnectMongo } from "../src/db/mongo.ts"
import { loadDemoData, seedDatabase } from "../src/db/seed.ts"
import { JobLock } from "../src/jobs/job-lock.model.ts"
import { runJobOnce, type Job } from "../src/jobs/scheduler.ts"
import { encryptSecret } from "../src/lib/secret-box.ts"
import { DAY_MS } from "../src/lib/datetime.ts"
import { Center } from "../src/modules/centers/center.model.ts"
import { Domain } from "../src/modules/infrastructure/domain.model.ts"
import { ItTask } from "../src/modules/infrastructure/it-task.model.ts"
import { ServerMetric } from "../src/modules/infrastructure/server-metric.model.ts"
import { Server } from "../src/modules/infrastructure/server.model.ts"
import { generateAgentKey, hashAgentKey, markSilentServersOffline } from "../src/modules/monitoring/agent.ts"
import { checkCrms, crmStatusFromProbe } from "../src/modules/monitoring/crm-check.ts"
import { checkDomains } from "../src/modules/monitoring/domain-check.ts"
import type { HttpProbeResult, Probes, TlsProbeResult } from "../src/modules/monitoring/probes.ts"
import { Lead } from "../src/modules/sales/lead.model.ts"
import { TelegramDelivery } from "../src/modules/settings/telegram-delivery.model.ts"
import { composeMessages, dispatchTelegramNotifications } from "../src/modules/settings/telegram-notify.ts"
import { TELEGRAM_SETTINGS_ID, TelegramSettings } from "../src/modules/settings/telegram-settings.model.ts"
import type { TelegramClient } from "../src/modules/settings/telegram-client.ts"
import { apiClient } from "./helpers/api.ts"
import { startTestMongo, type TestMongo } from "./helpers/mongo.ts"
import { listen, silentLogger, type TestServer } from "./helpers/server.ts"

const DEMO_DIR = fileURLToPath(new URL("../../crm-sotuv-paneli/demo-data", import.meta.url))
const KEY = randomBytes(32)
const BOT_TOKEN = "1234567890:AAEexampleexampleexampleexample_123"
const IT_CHAT = "-1000000000001"
const SALES_CHAT = "-1000000000002"

type Json = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any

let mongo: TestMongo
let server: TestServer
let api: ReturnType<typeof apiClient>
let itToken = ""

const days = (count: number, from = Date.now()) => new Date(from + count * DAY_MS)

/** Soxta tekshiruvlar: natijalar domen bo'yicha jadvaldan. */
const probeTable = {
  http: new Map<string, HttpProbeResult | null>(),
  tls: new Map<string, TlsProbeResult | null>(),
  dns: new Map<string, "ok" | "error" | null>(),
}
const probed: string[] = []
const fakeProbes: Probes = {
  async http(url) {
    probed.push(url)
    const host = new URL(url).hostname
    return probeTable.http.has(host) ? probeTable.http.get(host)! : { status: 200, ms: 120 }
  },
  async tls(host) {
    return probeTable.tls.has(host) ? probeTable.tls.get(host)! : null
  },
  async dns(host) {
    return probeTable.dns.has(host) ? probeTable.dns.get(host)! : "ok"
  },
}

/** Soxta Telegram: yuborilgan xabarlar; `failChats` dagilarga yetib bormaydi. */
const sent: { token: string; chatId: string; text: string }[] = []
const failChats = new Set<string>()
const fakeTelegram: TelegramClient = {
  async getBotUsername() {
    return "demo_crm_panel_bot"
  },
  async sendMessage(token, chatId, text) {
    if (failChats.has(chatId)) return false
    sent.push({ token, chatId, text })
    return true
  },
}

/** Bildirishnoma bo'lmaydigan "tinch" holat — har bir test o'zi hodisa yaratadi. */
async function calmDown() {
  await Center.updateMany({}, { $set: { "service.endDate": days(365), "technical.crmStatus": "online" } })
  await Server.updateMany({}, { $set: { status: "online" } })
  await Domain.updateMany({}, { $set: { expiresAt: days(365), dnsStatus: "ok", "ssl.expiresAt": days(365) } })
  await ItTask.updateMany({ type: "setup" }, { $set: { status: "done" } })
  await Lead.updateMany({ nextAction: { $ne: null } }, { $set: { "nextAction.dueAt": days(10) } })
}

before(async () => {
  mongo = await startTestMongo()
  await connectMongo({ uri: mongo.uri, dbName: "crm_jobs_test", logger: silentLogger, autoIndex: true })
  await seedDatabase(loadDemoData(DEMO_DIR))
  await calmDown()
  server = await listen(createApp({ logger: silentLogger, checkDb: async () => true, telegram: fakeTelegram, encryptionKey: KEY }))
  api = apiClient(server.url)
  itToken = await api.loginAs("it@demo.test")
})

after(async () => {
  await server?.close()
  await disconnectMongo()
  await mongo?.stop()
})

describe("rejalashtiruvchi", () => {
  const job = (name: string, run: Job["run"], intervalMs = 60_000): Job => ({ name, intervalMs, run })

  it("bir vaqtda faqat bitta nusxa; oraliqdan tez qayta ishlamaydi", async () => {
    let runs = 0
    let release!: () => void
    const slow = job("slow", async () => {
      runs += 1
      await new Promise<void>((resolve) => (release = resolve))
    })
    const now = new Date()
    const first = runJobOnce(slow, { logger: silentLogger, owner: "a", now })
    while (runs === 0) await new Promise((resolve) => setImmediate(resolve))
    // Ikkinchi nusxa — qulf band.
    assert.equal(await runJobOnce(slow, { logger: silentLogger, owner: "b", now }), false)
    release()
    assert.equal(await first, true)
    // Qulf ochildi, lekin oraliq hali o'tmagan.
    assert.equal(await runJobOnce(slow, { logger: silentLogger, owner: "b", now: new Date(now.getTime() + 30_000) }), false)
    // Oraliq o'tdi.
    const later = runJobOnce(slow, { logger: silentLogger, owner: "b", now: new Date(now.getTime() + 60_000) })
    while (runs === 1) await new Promise((resolve) => setImmediate(resolve))
    release()
    assert.equal(await later, true)
    assert.equal(runs, 2)
  })

  it("xato keyingi ishga to'sqinlik qilmaydi va saqlanadi; qulf muddati o'tsa — ochiladi", async () => {
    const now = new Date()
    const failing = job("failing", async () => {
      throw new Error("tekshiruv yiqildi")
    })
    assert.equal(await runJobOnce(failing, { logger: silentLogger, now }), true)
    const lock = (await JobLock.findById("failing").lean())!
    assert.equal(lock.lastError, "tekshiruv yiqildi")
    assert.equal(lock.lockedUntil, null)

    // Nusxa yiqilib qulf ochilmay qolgan holat.
    await JobLock.updateOne({ _id: "stuck" }, { $set: { lockedUntil: new Date(now.getTime() + 60_000), lastStartedAt: days(-1) } }, { upsert: true })
    const ok = job("stuck", async () => "ok")
    assert.equal(await runJobOnce(ok, { logger: silentLogger, now }), false)
    assert.equal(await runJobOnce(ok, { logger: silentLogger, now: new Date(now.getTime() + 61_000) }), true)
    assert.equal((await JobLock.findById("stuck").lean())!.lastError, null)
  })
})

describe("CRM tekshiruvi", () => {
  beforeEach(() => {
    probeTable.http.clear()
    probed.length = 0
  })

  it("holat javobdan: yo'q/5xx — offline, sekin — degraded, qolgani — online", () => {
    assert.equal(crmStatusFromProbe(null), "offline")
    assert.equal(crmStatusFromProbe({ status: 502, ms: 100 }), "offline")
    assert.equal(crmStatusFromProbe({ status: 200, ms: 3_500 }), "degraded")
    assert.equal(crmStatusFromProbe({ status: 302, ms: 200 }), "online")
    assert.equal(crmStatusFromProbe({ status: 401, ms: 200 }), "online")
  })

  it("aktiv, sozlangan markazlar tekshiriladi; o'zgarish vaqti faqat holat o'zgarganda yoziladi", async () => {
    const center = (await Center.findOne({ status: "active", "technical.domain": { $ne: null } }).lean())!
    const domain = center.technical.domain!
    const maintenance = (await Center.findOne({ _id: { $ne: center._id }, "technical.domain": { $ne: null } }).lean())!
    await Center.updateOne({ _id: maintenance._id }, { $set: { "technical.crmStatus": "maintenance" } })
    const inactive = (await Center.findOne({ status: "inactive" }).lean())!

    probeTable.http.set(domain, null)
    const t1 = new Date()
    const first = await checkCrms(fakeProbes, t1)
    assert.ok(first.checked > 0)
    assert.ok(probed.includes(`https://${domain}/`))
    assert.ok(!probed.includes(`https://${maintenance.technical.domain}/`))
    assert.ok(!probed.includes(`https://${inactive.technical.domain}/`))

    let after = (await Center.findById(center._id).lean())!.technical
    assert.equal(after.crmStatus, "offline")
    assert.equal(after.responseTimeMs, null)
    assert.equal(after.statusChangedAt?.getTime(), t1.getTime())

    // Yana ishlamayapti — o'zgarish vaqti eskisicha, tekshirilgan vaqt yangi.
    const t2 = new Date(t1.getTime() + 5 * 60_000)
    await checkCrms(fakeProbes, t2)
    after = (await Center.findById(center._id).lean())!.technical
    assert.equal(after.statusChangedAt?.getTime(), t1.getTime())
    assert.equal(after.lastCheckedAt?.getTime(), t2.getTime())

    // Tiklandi.
    probeTable.http.set(domain, { status: 200, ms: 240 })
    const t3 = new Date(t2.getTime() + 5 * 60_000)
    await checkCrms(fakeProbes, t3)
    after = (await Center.findById(center._id).lean())!.technical
    assert.equal(after.crmStatus, "online")
    assert.equal(after.responseTimeMs, 240)
    assert.equal(after.statusChangedAt?.getTime(), t3.getTime())
    assert.equal((await Center.findById(maintenance._id).lean())!.technical.crmStatus, "maintenance")
  })
})

describe("domen tekshiruvi", () => {
  it("DNS va SSL yangilanadi; aniqlab bo'lmagan natija bazani o'zgartirmaydi", async () => {
    const [a, b] = await Domain.find().sort({ _id: 1 }).limit(2).lean()
    const sslTo = days(80)
    probeTable.dns.set(a!.name, "error")
    probeTable.tls.set(a!.name, { validTo: sslTo, issuer: "Let's Encrypt" })
    probeTable.dns.set(b!.name, null)
    probeTable.tls.set(b!.name, null)

    const now = new Date()
    const result = await checkDomains(fakeProbes, now)
    assert.ok(result.changed >= 1)

    const updatedA = (await Domain.findById(a!._id).lean())!
    assert.equal(updatedA.dnsStatus, "error")
    assert.equal(updatedA.dnsChangedAt?.getTime(), now.getTime())
    assert.equal(updatedA.ssl.expiresAt.getTime(), sslTo.getTime())
    assert.equal(updatedA.ssl.issuer, "Let's Encrypt")

    const updatedB = (await Domain.findById(b!._id).lean())!
    assert.equal(updatedB.dnsStatus, b!.dnsStatus)
    assert.equal(updatedB.ssl.expiresAt.getTime(), b!.ssl.expiresAt.getTime())

    // Qayta — o'zgarish yo'q, yozilmaydi.
    const again = await checkDomains(fakeProbes, new Date(now.getTime() + 60_000))
    assert.equal(again.changed, 0)
    assert.equal((await Domain.findById(a!._id).lean())!.dnsChangedAt?.getTime(), now.getTime())

    probeTable.dns.clear()
    probeTable.tls.clear()
    await calmDown()
  })
})

describe("server agenti", () => {
  let key = ""
  let serverId = ""

  before(async () => {
    const target = (await Server.findOne({ name: "vps-hel-01" }).lean())!
    serverId = target._id.toHexString()
    key = generateAgentKey()
    await Server.updateOne({ _id: target._id }, { $set: { agentKeyHash: hashAgentKey(key) } })
  })

  const post = (body: unknown, authorization?: string) =>
    fetch(`${server.url}/api/agent/metrics`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(authorization ? { Authorization: authorization } : {}) },
      body: JSON.stringify(body),
    })
  const metrics = { cpu: 42.36, ram: 61, disk: 70, uptimeSeconds: 3600 }
  /** Keyingi metrika darhol qabul qilinsin (oraliq cheklovini testda kutmaslik uchun). */
  const allowNext = () => Server.updateOne({ _id: serverId }, { $set: { lastCheckedAt: days(-1) } })

  it("kalitsiz yoki noto'g'ri kalit — 401; noto'g'ri qiymat — 400", async () => {
    assert.equal((await post(metrics)).status, 401)
    assert.equal((await post(metrics, `Bearer ${generateAgentKey()}`)).status, 401)
    assert.equal((await post(metrics, `Basic ${key}`)).status, 401)
    // Noto'g'ri kalit — tana noto'g'ri bo'lsa ham 401 (avval kalit tekshiriladi).
    assert.equal((await post({ cpu: "x" }, `Bearer ${generateAgentKey()}`)).status, 401)
    assert.equal((await post({ ...metrics, cpu: 120 }, `Bearer ${key}`)).status, 400)
    assert.equal((await post({ ...metrics, uptimeSeconds: -1 }, `Bearer ${key}`)).status, 400)
  })

  it("metrika qabul qilinadi: yuklama, holat va tarix; kalit hech qayerda qaytmaydi", async () => {
    await allowNext()
    const response = await post(metrics, `Bearer ${key}`)
    assert.equal(response.status, 204)
    const record = (await Server.findById(serverId).lean())!
    assert.deepEqual(record.usage, { cpu: 42.4, ram: 61, disk: 70 })
    assert.equal(record.status, "online")
    assert.equal(record.uptimeSeconds, 3600)
    assert.equal(await ServerMetric.countDocuments({ serverId }), 1)

    const view = await api.call<Json>("GET", `/api/servers/${serverId}`, { token: itToken })
    assert.equal(view.status, 200)
    assert.ok(!("agentKeyHash" in view.body))
    assert.ok(!JSON.stringify(view.body).includes(hashAgentKey(key)))
  })

  it("yuqori yuklama — warning (o'zgarish vaqti bilan); texnik ishdagi server holati o'zgarmaydi", async () => {
    await allowNext()
    await post({ ...metrics, cpu: 91 }, `Bearer ${key}`)
    const warning = (await Server.findById(serverId).lean())!
    assert.equal(warning.status, "warning")
    assert.ok(warning.statusChangedAt)

    await Server.updateOne({ _id: serverId }, { $set: { status: "maintenance" } })
    await allowNext()
    await post(metrics, `Bearer ${key}`)
    assert.equal((await Server.findById(serverId).lean())!.status, "maintenance")
    await Server.updateOne({ _id: serverId }, { $set: { status: "online" } })
  })

  it("bitta kalitdan juda tez-tez (yoki bir vaqtda) — 429, ortiqcha yozuv yo'q", async () => {
    await allowNext()
    const before = await ServerMetric.countDocuments({ serverId })
    const statuses = (await Promise.all(Array.from({ length: 5 }, () => post(metrics, `Bearer ${key}`)))).map((r) => r.status)
    assert.deepEqual(statuses.toSorted(), [204, 429, 429, 429, 429])
    assert.equal((await post(metrics, `Bearer ${key}`)).status, 429)
    assert.equal(await ServerMetric.countDocuments({ serverId }), before + 1)
  })

  it("grafik: agentli server — haqiqiy qiymatlar (bo'lak bo'yicha o'rtacha), agentsiz — demo", async () => {
    await ServerMetric.deleteMany({ serverId })
    const base = Math.floor(Date.now() / 60_000) * 60_000 - 10 * 60_000
    await ServerMetric.insertMany([
      { serverId, timestamp: new Date(base + 5_000), cpu: 10, ram: 20, disk: 30 },
      { serverId, timestamp: new Date(base + 35_000), cpu: 20, ram: 40, disk: 30 },
      { serverId, timestamp: new Date(base + 60_000 + 1_000), cpu: 50, ram: 50, disk: 31 },
      { serverId, timestamp: days(-2), cpu: 99, ram: 99, disk: 99 },
    ])
    const real = await api.call<Json[]>("GET", `/api/servers/${serverId}/metrics?range=1h`, { token: itToken })
    assert.equal(real.status, 200)
    assert.deepEqual(real.body, [
      { timestamp: new Date(base).toISOString(), cpu: 15, ram: 30, disk: 30 },
      { timestamp: new Date(base + 60_000).toISOString(), cpu: 50, ram: 50, disk: 31 },
    ])

    const other = (await Server.findOne({ name: "vps-hel-02" }).lean())!
    const demo = await api.call<Json[]>("GET", `/api/servers/${other._id.toHexString()}/metrics?range=1h`, { token: itToken })
    assert.equal(demo.body.length, 60)
  })

  it("agent 5 daqiqa jim — offline; agentsiz serverlarga tegilmaydi", async () => {
    const now = new Date()
    await Server.updateOne({ _id: serverId }, { $set: { status: "online", lastCheckedAt: new Date(now.getTime() - 6 * 60_000) } })
    await Server.updateMany({ _id: { $ne: serverId } }, { $set: { lastCheckedAt: days(-3) } })
    const result = await markSilentServersOffline(now)
    assert.equal(result.offline, 1)
    const record = (await Server.findById(serverId).lean())!
    assert.equal(record.status, "offline")
    assert.equal(record.statusChangedAt?.getTime(), now.getTime())
    assert.equal(await Server.countDocuments({ status: "offline" }), 1)
  })
})

describe("Telegram'ga xabar", () => {
  const deps = { telegram: fakeTelegram, encryptionKey: KEY, panelUrl: "https://panel.demo.test" }

  before(async () => {
    await calmDown()
    await TelegramSettings.updateOne(
      { _id: TELEGRAM_SETTINGS_ID },
      { $set: { connected: true, tokenCipher: encryptSecret(BOT_TOKEN, KEY) } }
    )
  })

  beforeEach(() => {
    sent.length = 0
    failChats.clear()
  })

  it("ulanmagan bot yoki kalitsiz server — hech narsa yuborilmaydi", async () => {
    await Server.updateOne({ name: "vps-hel-01" }, { $set: { status: "offline" } })
    assert.deepEqual(await dispatchTelegramNotifications({ telegram: fakeTelegram }), { chats: 0, sent: 0, failed: 0 })
    assert.equal(sent.length, 0)
  })

  it("har bir chat faqat o'z turlarini oladi; bitta yig'ma xabar, havolalar bilan", async () => {
    const center = (await Center.findOne({ name: "Bilim Plus" }).lean())!
    await Center.updateOne({ _id: center._id }, { $set: { "service.endDate": days(-1) } })

    const result = await dispatchTelegramNotifications(deps)
    assert.deepEqual(result, { chats: 2, sent: 2, failed: 0 })
    const it = sent.find((message) => message.chatId === IT_CHAT)!
    const sales = sent.find((message) => message.chatId === SALES_CHAT)!
    assert.equal(it.token, BOT_TOKEN)
    assert.match(it.text, /yangi hodisalar: 1/)
    assert.match(it.text, /🔴 vps-hel-01 serveri ishlamayapti/)
    assert.match(it.text, /https:\/\/panel\.demo\.test\/infrastructure\/servers\/[0-9a-f]{24}/)
    assert.ok(!it.text.includes("Bilim Plus"))
    assert.match(sales.text, /🔴 Bilim Plus — xizmat muddati tugagan/)
    assert.ok(!sales.text.includes("vps-hel-01"))
  })

  it("bir hodisa ikki marta ketmaydi; yangi hodisa — keyingi xabarda", async () => {
    assert.deepEqual(await dispatchTelegramNotifications(deps), { chats: 0, sent: 0, failed: 0 })
    assert.equal(sent.length, 0)

    await Server.updateOne({ name: "vps-hel-02" }, { $set: { status: "offline", statusChangedAt: new Date() } })
    const result = await dispatchTelegramNotifications(deps)
    assert.deepEqual(result, { chats: 1, sent: 1, failed: 0 })
    assert.match(sent[0]!.text, /vps-hel-02/)
    assert.ok(!sent[0]!.text.includes("vps-hel-01"))
  })

  it("monitoring holatni qayta tasdiqlasa ham (lastCheckedAt yangilansa) — takror yo'q", async () => {
    await Server.updateMany({ status: "offline" }, { $set: { lastCheckedAt: days(2) } })
    assert.equal((await dispatchTelegramNotifications(deps, days(2))).sent, 0)
  })

  it("Telegram qabul qilmasa — belgi olib tashlanadi, keyingi safar qayta yuboriladi", async () => {
    await Server.updateOne({ name: "vps-ams-01" }, { $set: { status: "offline", statusChangedAt: new Date() } })
    failChats.add(IT_CHAT)
    assert.deepEqual(await dispatchTelegramNotifications(deps), { chats: 0, sent: 0, failed: 1 })
    failChats.clear()
    const retry = await dispatchTelegramNotifications(deps)
    assert.deepEqual(retry, { chats: 1, sent: 1, failed: 0 })
    assert.match(sent[0]!.text, /vps-ams-01/)
  })

  it("o'chirilgan chatga yuborilmaydi; uzoq ro'yxat bir nechta xabarga bo'linadi", async () => {
    await TelegramSettings.updateOne(
      { _id: TELEGRAM_SETTINGS_ID },
      { $set: { "chats.$[chat].isActive": false } },
      { arrayFilters: [{ "chat.chatId": SALES_CHAT }] }
    )
    await Center.updateOne({ name: "Ilm Nuri" }, { $set: { "service.endDate": days(-1) } })
    await dispatchTelegramNotifications(deps)
    assert.ok(!sent.some((message) => message.chatId === SALES_CHAT))

    const many = Array.from({ length: 80 }, (_, i) => ({
      id: `server_offline:${i}:2026-01-01`,
      kind: "server_offline" as const,
      severity: "critical" as const,
      params: { server: `vps-${"x".repeat(40)}-${i}` },
      href: `/infrastructure/servers/${i}`,
      createdAt: new Date(),
    }))
    const messages = composeMessages(many, "https://panel.demo.test")
    assert.ok(messages.length > 1)
    assert.ok(messages.every((message) => message.text.length <= 4096))
    assert.equal(messages.reduce((sum, message) => sum + message.items.length, 0), 80)
  })

  it("yuborilganlar belgisi — unikal", async () => {
    const duplicates = await TelegramDelivery.aggregate([
      { $group: { _id: { chatId: "$chatId", id: "$notificationId" }, count: { $sum: 1 } } },
      { $match: { count: { $gt: 1 } } },
    ])
    assert.deepEqual(duplicates, [])
  })
})

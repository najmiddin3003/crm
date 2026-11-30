/**
 * IT moduli API — haqiqiy MongoDB va demo ma'lumotlar bilan.
 * Demo: 7 server, 24 domen (1 tasi DNS xatosi bilan), 9 ta IT vazifasi (4 tasi bajarilgan).
 */
import assert from "node:assert/strict"
import { after, before, describe, it } from "node:test"
import { fileURLToPath } from "node:url"

import { Types } from "mongoose"

import { createApp } from "../src/app.ts"
import { connectMongo, disconnectMongo } from "../src/db/mongo.ts"
import { loadDemoData, seedDatabase } from "../src/db/seed.ts"
import { uzCollator } from "../src/lib/text.ts"
import { Domain } from "../src/modules/infrastructure/domain.model.ts"
import { generateMetrics } from "../src/modules/infrastructure/metrics.ts"
import { apiClient } from "./helpers/api.ts"
import { startTestMongo, type TestMongo } from "./helpers/mongo.ts"
import { listen, silentLogger, type TestServer } from "./helpers/server.ts"

const DEMO_DIR = fileURLToPath(new URL("../../crm-sotuv-paneli/demo-data", import.meta.url))

const HEL_02 = "691de838892a64f579f8baf3" // 5 ta markaz
const TSH_01 = "69a1be38445e0fce3161e086" // offline
const SMART_KIDS_TASK = "6b069438b0a1cfff641b324b" // setup, in_progress

type Json = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any

let mongo: TestMongo
let server: TestServer
let api: ReturnType<typeof apiClient>
const tokens: Record<"director" | "it" | "sales", string> = { director: "", it: "", sales: "" }

const get = (path: string, token = tokens.it) => api.call<Json>("GET", path, { token })
const send = (method: string, path: string, body: unknown, token = tokens.it) => api.call<Json>(method, path, { token, body })

const serverInput = () => ({
  name: "VPS-Sam-01",
  provider: " Hetzner ",
  location: "Samarqand",
  ipAddress: "198.51.100.77",
  os: "Ubuntu 24.04 LTS",
  specs: { cpuCores: 4, ramGb: 8, diskGb: 160 },
  notes: "",
})

before(async () => {
  mongo = await startTestMongo()
  await connectMongo({ uri: mongo.uri, dbName: "crm_infra_test", logger: silentLogger, autoIndex: true })
  await seedDatabase(loadDemoData(DEMO_DIR))
  server = await listen(createApp({ logger: silentLogger, checkDb: async () => true }))
  api = apiClient(server.url)
  tokens.director = await api.loginAs("direktor@demo.test")
  tokens.it = await api.loginAs("it@demo.test")
  tokens.sales = await api.loginAs("sotuv1@demo.test")
})

after(async () => {
  await server?.close()
  await disconnectMongo()
  await mongo?.stop()
})

describe("ruxsatlar", () => {
  it("kirmagan — 401; direktor va sotuv — 403 (faqat IT xodimi)", async () => {
    const paths = ["/api/infrastructure/overview", "/api/servers", `/api/servers/${HEL_02}`, "/api/domains", "/api/it-tasks"]
    for (const path of paths) {
      assert.equal((await api.call("GET", path)).status, 401, path)
      assert.equal((await get(path, tokens.director)).status, 403, path)
      assert.equal((await get(path, tokens.sales)).status, 403, path)
      assert.equal((await get(path)).status, 200, path)
    }
    assert.equal((await send("POST", "/api/servers", serverInput(), tokens.director)).status, 403)
    assert.equal((await send("POST", `/api/it-tasks/${SMART_KIDS_TASK}/status`, { status: "done" }, tokens.director)).status, 403)
  })
})

describe("umumiy ko'rinish", () => {
  it("serverlar holati, o'rtacha yuklama (ishlamayotganisiz), domen/SSL/DNS, ochiq vazifalar", async () => {
    const { body } = await get("/api/infrastructure/overview")
    assert.deepEqual(body.servers, { online: 4, warning: 1, offline: 1, maintenance: 1 })
    for (const value of Object.values(body.averageUsage as Record<string, number>)) assert.ok(value > 0 && value <= 100)
    assert.equal(body.dnsErrors, 1)
    assert.equal(body.openTasks, 5)
    assert.equal(typeof body.domainsExpiringSoon, "number")
    assert.equal(typeof body.sslExpiringSoon, "number")
  })
})

describe("serverlar", () => {
  it("ro'yxat: standart — nom bo'yicha, markazlar soni hisoblanadi", async () => {
    const { body } = await get("/api/servers?pageSize=100")
    assert.equal(body.total, 7)
    const names = body.items.map((s: Json) => s.name)
    assert.deepEqual(names, [...names].sort(uzCollator.compare))
    const hel02 = body.items.find((s: Json) => s._id === HEL_02)
    assert.equal(hel02.centerCount, 5)
    assert.equal(body.items.reduce((sum: number, s: Json) => sum + s.centerCount, 0), 23)
  })

  it("saralash (cpu, markazlar soni) va filtrlar (holat, provayder, qidiruv)", async () => {
    const cpu = (await get("/api/servers?sortBy=cpu&sortOrder=desc&pageSize=100")).body.items.map((s: Json) => s.usage.cpu)
    assert.deepEqual(cpu, [...cpu].sort((a, b) => b - a))
    const counts = (await get("/api/servers?sortBy=centerCount&pageSize=100")).body.items.map((s: Json) => s.centerCount)
    assert.deepEqual(counts, [...counts].sort((a, b) => a - b))

    assert.deepEqual((await get("/api/servers?status=offline")).body.items.map((s: Json) => s.name), ["vps-tsh-01"])
    assert.equal((await get(`/api/servers?provider=${encodeURIComponent("Mahalliy DC")}`)).body.total, 2)
    assert.deepEqual((await get("/api/servers?search=198.51.100")).body.items.map((s: Json) => s.name).sort(), [
      "vps-ams-01",
      "vps-fra-01",
    ])
    const page2 = (await get("/api/servers?pageSize=5&page=9")).body
    assert.deepEqual([page2.page, page2.items.length, page2.totalPages], [2, 2, 2])
  })

  it("bitta server; noto'g'ri yoki yo'q ID — 404", async () => {
    const { body } = await get(`/api/servers/${HEL_02}`)
    assert.deepEqual([body.name, body.centerCount, body.ipAddress], ["vps-hel-02", 5, "203.0.113.11"])
    assert.equal((await get("/api/servers/abc")).status, 404)
    assert.equal((await get(`/api/servers/${new Types.ObjectId().toHexString()}`)).status, 404)
  })

  it("yangi server: nom kichik harfga, holat online, yuklama 0; takroriy nom — 409", async () => {
    const created = await send("POST", "/api/servers", serverInput())
    assert.equal(created.status, 201)
    assert.deepEqual(
      [created.body.name, created.body.provider, created.body.status, created.body.notes, created.body.centerCount],
      ["vps-sam-01", "Hetzner", "online", null, 0]
    )
    assert.deepEqual(created.body.usage, { cpu: 0, ram: 0, disk: 0 })

    const duplicate = await send("POST", "/api/servers", { ...serverInput(), name: "vps-sam-01" })
    assert.deepEqual([duplicate.status, duplicate.body.fieldErrors], [409, { name: "duplicate" }])
  })

  it("maydon xatolari panel formasi kalitlari bilan (`specs` — bitta maydon)", async () => {
    const empty = await send("POST", "/api/servers", {})
    assert.deepEqual(empty.body.fieldErrors, {
      name: "required",
      provider: "required",
      location: "required",
      ipAddress: "required",
      os: "required",
      specs: "required",
    })
    const bad = await send("POST", "/api/servers", {
      ...serverInput(),
      name: "-yomon nom",
      ipAddress: "300.1.1.1",
      specs: { cpuCores: 0, ramGb: 8, diskGb: 160 },
    })
    assert.deepEqual(bad.body.fieldErrors, { name: "invalid", ipAddress: "invalid", specs: "invalid" })
  })

  it("tahrirlash: faqat berilgan maydonlar; holat/yuklama tanadan o'zgarmaydi; nom band — 409", async () => {
    const before = (await get(`/api/servers/${HEL_02}`)).body
    const reply = await send("PATCH", `/api/servers/${HEL_02}`, {
      location: "Helsinki-2",
      notes: "Yangi disk",
      status: "offline",
      usage: { cpu: 1, ram: 1, disk: 1 },
    })
    assert.equal(reply.status, 200)
    assert.deepEqual([reply.body.location, reply.body.notes, reply.body.status], ["Helsinki-2", "Yangi disk", before.status])
    assert.deepEqual(reply.body.usage, before.usage)
    assert.equal(reply.body.centerCount, 5)

    assert.equal((await send("PATCH", `/api/servers/${HEL_02}`, { name: "vps-hel-02" })).status, 200, "o'z nomi — band emas")
    assert.equal((await send("PATCH", `/api/servers/${HEL_02}`, { name: "vps-hel-01" })).status, 409)
    assert.equal((await send("PATCH", `/api/servers/${new Types.ObjectId().toHexString()}`, { os: "Debian 12" })).status, 404)
  })

  it("metrikalar: davr bo'yicha nuqtalar soni, 0–100, ishlamayotgan server oxirida 0", async () => {
    for (const [range, points] of [["1h", 60], ["24h", 96], ["7d", 168]] as const) {
      const { body } = await get(`/api/servers/${HEL_02}/metrics?range=${range}`)
      assert.equal(body.length, points, range)
      for (const point of body as Json[]) {
        for (const key of ["cpu", "ram", "disk"]) assert.ok(point[key] >= 0 && point[key] <= 100)
      }
    }
    const offline = (await get(`/api/servers/${TSH_01}/metrics?range=1h`)).body as Json[]
    assert.deepEqual([offline.at(-1)!.cpu, offline.at(-1)!.ram], [0, 0])
    assert.equal((await get(`/api/servers/${HEL_02}/metrics?range=1y`)).status, 400)
    assert.equal((await get(`/api/servers/${HEL_02}/metrics`)).status, 400)
  })
})

describe("metrikalar generatori", () => {
  const record = { _id: new Types.ObjectId(HEL_02), status: "online" as const, usage: { cpu: 47, ram: 60, disk: 40 } }
  const now = Date.parse("2026-11-30T10:07:00.000Z")

  it("deterministik: bir xil vaqt — bir xil qiymat; qadam davrga mos", () => {
    assert.deepEqual(generateMetrics(record, "24h", now), generateMetrics(record, "24h", now))
    const points = generateMetrics(record, "24h", now)
    assert.equal(Date.parse(points[1]!.timestamp) - Date.parse(points[0]!.timestamp), 15 * 60_000)
    assert.equal(points.at(-1)!.timestamp, "2026-11-30T10:00:00.000Z")
  })
})

describe("domenlar", () => {
  it("ro'yxat: standart — tugash sanasi bo'yicha, markaz nomi va SSL holati bilan", async () => {
    const { body } = await get("/api/domains?pageSize=100")
    assert.equal(body.total, 24)
    const dates = body.items.map((d: Json) => d.expiresAt)
    assert.deepEqual(dates, [...dates].sort())
    const bilim = body.items.find((d: Json) => d.name === "bilimplus.test")
    assert.equal(bilim.centerName, "Bilim Plus")
    assert.ok(["valid", "expiring", "expired"].includes(bilim.ssl.status))
  })

  it("filtrlar: DNS, SSL holati, muddati yaqin; qidiruv markaz nomi va registrator bo'yicha", async () => {
    assert.deepEqual((await get("/api/domains?dnsStatus=error")).body.items.map((d: Json) => d.name), ["barkamol.test"])
    const now = Date.now()
    for (const status of ["valid", "expiring", "expired"]) {
      for (const domain of (await get(`/api/domains?sslStatus=${status}&pageSize=100`)).body.items as Json[]) {
        assert.equal(domain.ssl.status, status)
      }
    }
    const soon = (await get("/api/domains?expiringWithinDays=30&pageSize=100")).body.items as Json[]
    const limit = now + 30 * 86_400_000
    for (const domain of soon) assert.ok(Date.parse(domain.expiresAt) <= limit || Date.parse(domain.ssl.expiresAt) <= limit)

    assert.deepEqual((await get(`/api/domains?search=${encodeURIComponent("omad ta'lim")}`)).body.items.map((d: Json) => d.name), [
      "omadtalim.test",
    ])
    assert.equal((await get("/api/domains?search=ahost&pageSize=100")).body.total, 6)
    const byName = (await get("/api/domains?sortBy=name&sortOrder=desc&pageSize=3")).body.items.map((d: Json) => d.name)
    assert.deepEqual(byName, ["ziyonur.test", "zukko.test", "yangiavlod.test"].sort().reverse())
  })

  it("tahrirlash: avtomatik uzaytirish, registrator, muddat; noto'g'ri sana — 400", async () => {
    const domain = await Domain.findOne({ name: "zukko.test" }).lean()
    const id = domain!._id.toHexString()
    const expiresAt = "2028-01-15T00:00:00.000Z"
    const reply = await send("PATCH", `/api/domains/${id}`, { autoRenew: !domain!.autoRenew, registrar: " Ahost ", expiresAt })
    assert.equal(reply.status, 200)
    assert.deepEqual([reply.body.autoRenew, reply.body.registrar, reply.body.expiresAt], [!domain!.autoRenew, "Ahost", expiresAt])
    assert.equal(reply.body.centerName, "Zukko Akademiya")

    const bad = await send("PATCH", `/api/domains/${id}`, { expiresAt: "ertaga", autoRenew: "ha" })
    assert.deepEqual(bad.body.fieldErrors, { expiresAt: "invalid", autoRenew: "invalid" })
    assert.equal((await send("PATCH", `/api/domains/${id}`, { registrar: "x" }, tokens.director)).status, 403)
  })
})

describe("IT vazifalari", () => {
  it("standart tartib: jarayonda → bajarilishi kerak → bajarilgan, ichida muddat bo'yicha", async () => {
    const { body } = await get("/api/it-tasks?pageSize=100")
    assert.equal(body.total, 9)
    const order = { in_progress: 0, todo: 1, done: 2 } as Record<string, number>
    const keys = body.items.map((t: Json) => `${order[t.status]}|${t.dueDate}`)
    assert.deepEqual(keys, [...keys].sort())
    const smart = body.items.find((t: Json) => t._id === SMART_KIDS_TASK)
    assert.equal(smart.centerName, "Smart Kids")
    assert.equal(body.items.find((t: Json) => t.type === "incident").centerName, null)
  })

  it("filtrlar, qidiruv (sarlavha yoki markaz nomi), saralash", async () => {
    assert.equal((await get("/api/it-tasks?type=incident")).body.total, 2)
    assert.equal((await get("/api/it-tasks?status=done")).body.total, 4)
    assert.equal((await get(`/api/it-tasks?search=${encodeURIComponent("Omad Ta‘lim")}`)).body.total, 1)
    assert.equal((await get("/api/it-tasks?search=vps-tsh")).body.total, 2)
    const created = (await get("/api/it-tasks?sortBy=createdAt&sortOrder=desc&pageSize=100")).body.items.map(
      (t: Json) => t.createdAt
    )
    assert.deepEqual(created, [...created].sort().reverse())
    assert.equal((await get("/api/it-tasks?sortBy=title")).status, 400)
  })

  it("holatni o'zgartirish; noto'g'ri holat — 400, yo'q vazifa — 404", async () => {
    const reply = await send("POST", `/api/it-tasks/${SMART_KIDS_TASK}/status`, { status: "done" })
    assert.deepEqual([reply.status, reply.body.status, reply.body.centerName], [200, "done", "Smart Kids"])
    assert.equal((await get("/api/infrastructure/overview")).body.openTasks, 4)

    const bad = await send("POST", `/api/it-tasks/${SMART_KIDS_TASK}/status`, { status: "cancelled" })
    assert.deepEqual(bad.body.fieldErrors, { status: "invalid" })
    const missing = await send("POST", `/api/it-tasks/${new Types.ObjectId().toHexString()}/status`, { status: "done" })
    assert.equal(missing.status, 404)
  })
})

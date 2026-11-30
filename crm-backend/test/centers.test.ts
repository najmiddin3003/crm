/**
 * Markazlar API — haqiqiy MongoDB va demo ma'lumotlar bilan.
 * Demo: 25 markaz (2 tasi noaktiv); sotuv1 — 9 ta, sotuv2 — 8 ta, sotuv3 — 8 ta.
 */
import assert from "node:assert/strict"
import { after, before, describe, it } from "node:test"
import { fileURLToPath } from "node:url"

import { Types } from "mongoose"

import { createApp } from "../src/app.ts"
import { connectMongo, disconnectMongo } from "../src/db/mongo.ts"
import { loadDemoData, seedDatabase } from "../src/db/seed.ts"
import { withTransaction } from "../src/db/transaction.ts"
import { uzCollator } from "../src/lib/text.ts"
import { CenterActivity } from "../src/modules/centers/center-activity.model.ts"
import { Center } from "../src/modules/centers/center.model.ts"
import { insertCenter } from "../src/modules/centers/center.service.ts"
import { ItTask } from "../src/modules/infrastructure/it-task.model.ts"
import { apiClient } from "./helpers/api.ts"
import { startTestMongo, type TestMongo } from "./helpers/mongo.ts"
import { listen, silentLogger, type TestServer } from "./helpers/server.ts"

const DEMO_DIR = fileURLToPath(new URL("../../crm-sotuv-paneli/demo-data", import.meta.url))

const SALES1_ID = "65a000000000000000000003"
const SALES2_ID = "65a000000000000000000004"
/** sotuv1 ning hali sozlanmagan markazi (crmStatus: pending). */
const OMAD_ID = "6b0ab2e8b656d4e3783cb916"
const SERVER_WARNING = { _id: "693eddb8ae82e20e86523ee9", name: "vps-fra-01" }

type Json = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any

let mongo: TestMongo
let server: TestServer
let api: ReturnType<typeof apiClient>
const tokens: Record<"director" | "it" | "sales1" | "sales2", string> = { director: "", it: "", sales1: "", sales2: "" }

const get = (path: string, token: string) => api.call<Json>("GET", path, { token })
const send = (method: string, path: string, token: string, body: unknown) => api.call<Json>(method, path, { token, body })

/** sotuv1 ning ixtiyoriy markazi (`skip` — nechinchisi). */
async function salesCenterId(managerId = SALES1_ID, skip = 0): Promise<string> {
  const center = await Center.findOne({ managerId: new Types.ObjectId(managerId), status: "active" })
    .sort({ _id: 1 })
    .skip(skip)
    .lean()
  return center!._id.toHexString()
}

const validInput = () => ({
  name: "Yangi Avlod",
  city: "Toshkent",
  website: "https://yangi-avlod.test",
  contact: { fullName: "Aziz Karimov", phone: "00 123 45 67", email: "Aziz@Yangi-Avlod.test" },
  service: { startDate: "2026-12-01T00:00:00.000Z", endDate: "2027-12-01T00:00:00.000Z" },
  notes: "  Demo darsdan keyin  ",
})

before(async () => {
  mongo = await startTestMongo()
  await connectMongo({ uri: mongo.uri, dbName: "crm_centers_test", logger: silentLogger, autoIndex: false })
  await seedDatabase(loadDemoData(DEMO_DIR))
  server = await listen(createApp({ logger: silentLogger, checkDb: async () => true }))
  api = apiClient(server.url)
  tokens.director = await api.loginAs("direktor@demo.test")
  tokens.it = await api.loginAs("it@demo.test")
  tokens.sales1 = await api.loginAs("sotuv1@demo.test")
  tokens.sales2 = await api.loginAs("sotuv2@demo.test")
})

after(async () => {
  await server?.close()
  await disconnectMongo()
  await mongo?.stop()
})

describe("GET /api/centers — ro'yxat", () => {
  it("kirmagan — 401", async () => {
    assert.equal((await api.call("GET", "/api/centers")).status, 401)
  })

  it("direktor: hammasi, standart tartib — ulangan sana bo'yicha yangisi birinchi, barcha qismlar", async () => {
    const { status, body } = await get("/api/centers", tokens.director)
    assert.equal(status, 200)
    assert.deepEqual({ total: body.total, page: body.page, pageSize: body.pageSize, totalPages: body.totalPages }, {
      total: 25,
      page: 1,
      pageSize: 10,
      totalPages: 3,
    })
    const dates = body.items.map((item: Json) => item.connectedAt)
    assert.deepEqual(dates, [...dates].sort().reverse())
    const first = body.items[0]
    assert.ok(first.contact && first.business && first.technical)
    assert.match(first._id, /^[0-9a-f]{24}$/)
    assert.match(first.service.endDate, /^\d{4}-\d{2}-\d{2}T.*Z$/)
    assert.equal(typeof first.business.managerName, "string")
    assert.ok(first.business.managerName.length > 0)
  })

  it("sotuv menejeri: faqat o'zining markazlari, texnik qism umuman yo'q", async () => {
    const { body } = await get("/api/centers?pageSize=100", tokens.sales1)
    assert.equal(body.total, 9)
    for (const item of body.items) {
      assert.equal(item.business.managerId, SALES1_ID)
      assert.ok(item.contact)
      assert.equal("technical" in item, false)
    }
  })

  it("IT xodimi: kontakt va texnik qism bor, sotuv (business) qismi yo'q", async () => {
    const { body } = await get("/api/centers?pageSize=100", tokens.it)
    assert.equal(body.total, 25)
    const withServer = body.items.find((item: Json) => item.technical.serverId)
    assert.ok(withServer.technical.serverName && withServer.technical.serverIp)
    assert.ok(body.items.every((item: Json) => item.contact && !("business" in item)))
  })

  it("nom bo'yicha — o'zbek alifbosi tartibida (O‘, G‘, Sh, Ch — oxirida), teskarisi ham", async () => {
    const asc = (await get("/api/centers?sortBy=name&pageSize=100", tokens.director)).body.items.map((i: Json) => i.name)
    assert.deepEqual(asc, [...asc].sort(uzCollator.compare))
    const desc = (await get("/api/centers?sortBy=name&sortOrder=desc&pageSize=100", tokens.director)).body.items
    assert.deepEqual(desc.map((i: Json) => i.name), [...asc].reverse())
    const page2 = (await get("/api/centers?sortBy=name&page=2&pageSize=10", tokens.director)).body.items
    assert.deepEqual(page2.map((i: Json) => i.name), asc.slice(10, 20))
  })

  it("xizmat muddati bo'yicha saralash va filtrlar (holat, muddat, shahar)", async () => {
    const byEnd = (await get("/api/centers?sortBy=serviceEndDate&pageSize=100", tokens.director)).body.items
    const ends = byEnd.map((i: Json) => i.service.endDate)
    assert.deepEqual(ends, [...ends].sort())

    assert.equal((await get("/api/centers?status=inactive", tokens.director)).body.total, 2)
    const expiring = (await get("/api/centers?serviceState=expiring&pageSize=100", tokens.director)).body
    const now = Date.now()
    for (const item of expiring.items) {
      const left = Date.parse(item.service.endDate) - now
      assert.ok(left >= 0 && left <= 30 * 86_400_000, item.name)
    }
    const city = (await get("/api/centers?city=Toshkent&pageSize=100", tokens.director)).body
    assert.ok(city.total > 0 && city.items.every((i: Json) => i.city === "Toshkent"))
  })

  it("qidiruv: katta-kichik harf va apostrof farqsiz; regex belgilar oddiy matn", async () => {
    for (const search of ["ta'lim", "TA‘LIM", "ta`lim"]) {
      const names = (await get(`/api/centers?search=${encodeURIComponent(search)}&pageSize=100`, tokens.director)).body
        .items.map((i: Json) => i.name)
      assert.deepEqual(names.sort(), ["Mezon Ta’lim", "Omad Ta’lim"].sort(), search)
    }
    assert.equal((await get(`/api/centers?search=${encodeURIComponent(".*")}`, tokens.director)).body.total, 0)
  })

  it("qidiruv maydonlari ruxsatga bog'liq: sotuv menejeri domen bo'yicha topa olmaydi", async () => {
    const center = await Center.findOne({ managerId: new Types.ObjectId(SALES1_ID), "technical.domain": { $ne: null } }).lean()
    const domain = center!.technical.domain!
    assert.ok((await get(`/api/centers?search=${domain}`, tokens.director)).body.total >= 1)
    assert.equal((await get(`/api/centers?search=${domain}`, tokens.sales1)).body.total, 0)
    const phone = center!.contact.phone.slice(-5)
    assert.ok((await get(`/api/centers?search=${encodeURIComponent(phone)}`, tokens.sales1)).body.total >= 1)
  })

  it("texnik filtrlar (crmStatus, serverId) — texnik ruxsatsiz 403", async () => {
    assert.equal((await get("/api/centers?crmStatus=offline", tokens.sales1)).status, 403)
    assert.equal((await get(`/api/centers?serverId=${SERVER_WARNING._id}`, tokens.sales1)).status, 403)
    const offline = (await get("/api/centers?crmStatus=offline&status=active", tokens.director)).body
    assert.deepEqual(offline.items.map((i: Json) => i.name).sort(), ["Durdona", "Istiqbol"])
  })

  it("oxirgi sahifadan katta sahifa — oxirgi sahifa; noto'g'ri parametr — 400", async () => {
    const last = (await get("/api/centers?page=99", tokens.director)).body
    assert.equal(last.page, 3)
    assert.equal(last.items.length, 5)
    const bad = await get("/api/centers?sortBy=password&pageSize=1000&serverId=xyz", tokens.director)
    assert.equal(bad.status, 400)
    assert.deepEqual(bad.body.fieldErrors, { sortBy: "invalid", pageSize: "invalid", serverId: "invalid" })
  })
})

describe("GET /api/centers/:id, stats, filter-options, activity", () => {
  it("bitta markaz: o'ziniki — 200, boshqa menejerniki va noto'g'ri ID — 404", async () => {
    const own = await salesCenterId()
    assert.equal((await get(`/api/centers/${own}`, tokens.sales1)).body._id, own)
    assert.deepEqual((await get(`/api/centers/${own}`, tokens.sales2)).body, { code: "not_found" })
    assert.equal((await get("/api/centers/yoq", tokens.director)).status, 404)
    assert.equal((await get(`/api/centers/${new Types.ObjectId().toHexString()}`, tokens.director)).status, 404)
  })

  it("texnik qism: domen/SSL holati hisoblanadi, server nomi va IP'si qo'shiladi", async () => {
    const center = await Center.findOne({ "technical.serverId": { $ne: null }, "technical.domain": { $ne: null } }).lean()
    const { technical } = (await get(`/api/centers/${center!._id.toHexString()}`, tokens.it)).body
    assert.ok(["ok", "expiring", "expired", "dns_error"].includes(technical.domainStatus))
    assert.ok(["valid", "expiring", "expired"].includes(technical.sslStatus))
    assert.match(technical.serverIp, /^(192\.0\.2|198\.51\.100|203\.0\.113)\./)
  })

  it("statistika: ko'rinish doirasi bo'yicha, crmDown — faqat texnik ruxsat bilan", async () => {
    const director = (await get("/api/centers/stats", tokens.director)).body
    assert.equal(director.total, 25)
    assert.equal(director.active, 23)
    assert.equal(director.inactive, 2)
    assert.equal(director.crmDown, 2)
    assert.ok(director.expiringSoon >= 1)

    const sales = (await get("/api/centers/stats", tokens.sales1)).body
    assert.equal(sales.total, 9)
    assert.equal("crmDown" in sales, false)
  })

  it("filtr variantlari: shaharlar alifbo tartibida, serverlar — faqat texnik ruxsat bilan", async () => {
    const director = (await get("/api/centers/filter-options", tokens.director)).body
    assert.deepEqual(director.cities, [...director.cities].sort(uzCollator.compare))
    assert.equal(director.servers.length, 7)
    assert.deepEqual(Object.keys(director.servers[0]).sort(), ["_id", "name"])
    const sales = (await get("/api/centers/filter-options", tokens.sales1)).body
    assert.equal("servers" in sales, false)
    const own = await Center.distinct("city", { managerId: new Types.ObjectId(SALES1_ID) })
    assert.deepEqual([...sales.cities].sort(), own.sort())
  })

  it("faoliyat tarixi: texnik yozuvlar faqat texnik ruxsat bilan, yangisi birinchi, ism bilan", async () => {
    const withTech = await CenterActivity.findOne({ category: "technical" }).lean()
    const center = await Center.findById(withTech!.centerId).lean()
    const id = center!._id.toHexString()

    const it = (await get(`/api/centers/${id}/activity`, tokens.it)).body as Json[]
    assert.ok(it.some((item) => item.category === "technical"))
    const dates = it.map((item) => item.createdAt)
    assert.deepEqual(dates, [...dates].sort().reverse())
    assert.ok(it.every((item) => item.actorName.length > 0))

    const managerToken = center!.managerId.toHexString() === SALES1_ID ? tokens.sales1 : tokens.director
    const general = (await get(`/api/centers/${id}/activity`, managerToken)).body as Json[]
    if (managerToken === tokens.sales1) assert.ok(general.every((item) => item.category === "general"))
  })
})

describe("POST /api/centers — yangi markaz", () => {
  it("sotuv menejeri qo'shadi: o'ziga biriktiriladi, tarix va IT'ga sozlash vazifasi yoziladi", async () => {
    const { status, body } = await send("POST", "/api/centers", tokens.sales1, { ...validInput(), managerId: SALES2_ID, status: "inactive" })
    assert.equal(status, 201)
    assert.equal(body.status, "active", "status tanadan olinmaydi")
    assert.equal(body.business.managerId, SALES1_ID, "managerId tanadan olinmaydi")
    assert.equal(body.contact.phone, "+998 00 123 45 67")
    assert.equal(body.contact.email, "aziz@yangi-avlod.test")
    assert.equal(body.business.notes, "Demo darsdan keyin")
    assert.equal("technical" in body, false)

    const id = new Types.ObjectId(body._id as string)
    const stored = await Center.findById(id).lean()
    assert.equal(stored!.technical.crmStatus, "pending")
    assert.deepEqual(
      (await CenterActivity.find({ centerId: id }).lean()).map((a) => a.kind),
      ["created"]
    )
    const task = await ItTask.findOne({ centerId: id }).lean()
    assert.equal(task!.type, "setup")
    assert.equal(task!.title, "Yangi Avlod uchun server va domenni sozlash")
    assert.ok(task!.dueDate! > new Date())
  })

  it("faqat `centers:create` ruxsati bilan (direktor va IT — 403)", async () => {
    assert.equal((await send("POST", "/api/centers", tokens.director, validInput())).status, 403)
    assert.equal((await send("POST", "/api/centers", tokens.it, validInput())).status, 403)
  })

  it("maydon xatolari panel kodlari bilan", async () => {
    const empty = await send("POST", "/api/centers", tokens.sales1, {})
    assert.deepEqual(empty.body.fieldErrors, {
      name: "required",
      city: "required",
      contact: "required",
      service: "required",
    })
    const bad = await send("POST", "/api/centers", tokens.sales1, {
      ...validInput(),
      name: "A",
      website: "sayt",
      contact: { fullName: "  ", phone: "12345", email: "pochta" },
      service: { startDate: "2027-01-01T00:00:00.000Z", endDate: "2026-01-01T00:00:00.000Z" },
    })
    assert.deepEqual(bad.body.fieldErrors, {
      name: "invalid",
      website: "invalid",
      "contact.fullName": "required",
      "contact.phone": "invalid",
      "contact.email": "invalid",
      "service.endDate": "date_order",
    })
  })

  it("tranzaksiya: xato bo'lsa markaz ham, tarix ham, vazifa ham yozilmaydi", async () => {
    const before = await Promise.all([Center.countDocuments(), CenterActivity.countDocuments(), ItTask.countDocuments()])
    const input = { ...validInput(), name: "Yarim Yozilgan", website: null, notes: null }
    const parsed = {
      ...input,
      contact: { ...input.contact, email: null },
      service: { startDate: new Date(input.service.startDate), endDate: new Date(input.service.endDate) },
    }
    await assert.rejects(
      withTransaction(async (session) => {
        await insertCenter(session, parsed, new Types.ObjectId(SALES1_ID))
        throw new Error("sun'iy xato")
      }),
      /sun'iy xato/
    )
    const after = await Promise.all([Center.countDocuments(), CenterActivity.countDocuments(), ItTask.countDocuments()])
    assert.deepEqual(after, before)
  })
})

describe("O'zgartirish: ma'lumot, muddat, texnik, holat", () => {
  it("PATCH: o'z markazi — tahrirlanadi va tarixga yoziladi; boshqaniki — 404; direktor — 403", async () => {
    const id = await salesCenterId(SALES1_ID, 1)
    const reply = await send("PATCH", `/api/centers/${id}`, tokens.sales1, { city: " Samarqand ", managerId: SALES2_ID })
    assert.equal(reply.status, 200)
    assert.equal(reply.body.city, "Samarqand")
    assert.equal(reply.body.business.managerId, SALES1_ID)
    const last = await CenterActivity.findOne({ centerId: new Types.ObjectId(id) }).sort({ createdAt: -1 }).lean()
    assert.equal(last!.kind, "info_updated")

    assert.equal((await send("PATCH", `/api/centers/${id}`, tokens.sales2, { city: "Xiva" })).status, 404)
    assert.equal((await send("PATCH", `/api/centers/${id}`, tokens.director, { city: "Xiva" })).status, 403)
    const invalid = await send("PATCH", `/api/centers/${id}`, tokens.sales1, { name: "" })
    assert.deepEqual(invalid.body.fieldErrors, { name: "required" })
  })

  it("PUT service: direktor — istalgan markaz, sotuv — o'ziniki, IT — 403; tugash sanasi tarixga", async () => {
    const id = await salesCenterId(SALES2_ID)
    const center = await Center.findById(id).lean()
    const endDate = new Date(center!.service.endDate.getTime() + 365 * 86_400_000).toISOString()
    const service = { startDate: center!.service.startDate.toISOString(), endDate }

    const reply = await send("PUT", `/api/centers/${id}/service`, tokens.director, service)
    assert.equal(reply.status, 200)
    assert.equal(reply.body.service.endDate, endDate)
    const last = await CenterActivity.findOne({ centerId: new Types.ObjectId(id) }).sort({ createdAt: -1 }).lean()
    assert.deepEqual([last!.kind, last!.params], ["service_extended", { endDate }])

    assert.equal((await send("PUT", `/api/centers/${id}/service`, tokens.sales2, service)).status, 200)
    assert.equal((await send("PUT", `/api/centers/${id}/service`, tokens.sales1, service)).status, 404)
    assert.equal((await send("PUT", `/api/centers/${id}/service`, tokens.it, service)).status, 403)
  })

  it("PATCH technical: server biriktirilsa — CRM holati serverdan, tarixda server nomi", async () => {
    const reply = await send("PATCH", `/api/centers/${OMAD_ID}/technical`, tokens.it, {
      serverId: SERVER_WARNING._id,
      domain: "CRM.Omad-Talim.TEST",
      crmVersion: "3.2.1",
    })
    assert.equal(reply.status, 200)
    assert.equal(reply.body.technical.serverName, SERVER_WARNING.name)
    assert.equal(reply.body.technical.crmStatus, "degraded")
    assert.equal(reply.body.technical.domain, "crm.omad-talim.test")
    assert.equal(reply.body.technical.crmVersion, "3.2.1")
    const kinds = await CenterActivity.find({ centerId: new Types.ObjectId(OMAD_ID), category: "technical" })
      .sort({ _id: 1 })
      .lean()
    assert.deepEqual(kinds.map((a) => [a.kind, a.params]), [
      ["server_changed", { server: SERVER_WARNING.name }],
      ["technical_updated", { version: "3.2.1" }],
    ])

    const unset = await send("PATCH", `/api/centers/${OMAD_ID}/technical`, tokens.it, { serverId: null, domain: "" })
    assert.equal(unset.body.technical.serverId, null)
    assert.equal(unset.body.technical.domain, null)
    assert.equal(unset.body.technical.crmVersion, "3.2.1", "berilmagan maydon o'zgarmaydi")
  })

  it("PATCH technical: noto'g'ri qiymatlar — 400; faqat IT", async () => {
    const missing = await send("PATCH", `/api/centers/${OMAD_ID}/technical`, tokens.it, {
      serverId: new Types.ObjectId().toHexString(),
    })
    assert.deepEqual(missing.body, { code: "validation", fieldErrors: { serverId: "invalid" } })
    const bad = await send("PATCH", `/api/centers/${OMAD_ID}/technical`, tokens.it, { domain: "localhost", crmVersion: "v3" })
    assert.deepEqual(bad.body.fieldErrors, { domain: "invalid", crmVersion: "invalid" })
    assert.equal((await send("PATCH", `/api/centers/${OMAD_ID}/technical`, tokens.director, { crmVersion: "1.0.0" })).status, 403)
  })

  it("POST status: noaktiv qilish sababi majburiy; qaytarilganda sabab tozalanadi; faqat direktor", async () => {
    const id = await salesCenterId(SALES2_ID, 1)
    const noReason = await send("POST", `/api/centers/${id}/status`, tokens.director, { status: "inactive", reason: " " })
    assert.deepEqual(noReason.body, { code: "validation", fieldErrors: { reason: "required" } })

    const off = await send("POST", `/api/centers/${id}/status`, tokens.director, { status: "inactive", reason: "  To'lov qilinmadi " })
    assert.deepEqual([off.body.status, off.body.statusReason], ["inactive", "To'lov qilinmadi"])
    const on = await send("POST", `/api/centers/${id}/status`, tokens.director, { status: "active" })
    assert.deepEqual([on.body.status, on.body.statusReason], ["active", null])

    const changes = await CenterActivity.find({ centerId: new Types.ObjectId(id), kind: "status_changed" }).sort({ _id: 1 }).lean()
    assert.deepEqual(changes.map((a) => a.params), [{ status: "inactive", reason: "To'lov qilinmadi" }, { status: "active" }])

    assert.equal((await send("POST", `/api/centers/${id}/status`, tokens.sales2, { status: "inactive", reason: "sabab" })).status, 403)
    assert.equal((await send("POST", `/api/centers/${id}/status`, tokens.it, { status: "inactive", reason: "sabab" })).status, 403)
  })
})

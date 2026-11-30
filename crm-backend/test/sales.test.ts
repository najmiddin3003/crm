/**
 * Sotuv API — haqiqiy MongoDB va demo ma'lumotlar bilan.
 * Demo: 39 lid — sotuv1: 14 (5 sotilgan, 2 rad etilgan), sotuv2: 13, sotuv3: 12.
 */
import assert from "node:assert/strict"
import { after, before, describe, it } from "node:test"
import { fileURLToPath } from "node:url"

import { Types } from "mongoose"

import { createApp } from "../src/app.ts"
import { connectMongo, disconnectMongo } from "../src/db/mongo.ts"
import { loadDemoData, seedDatabase } from "../src/db/seed.ts"
import { startOfTashkentDay, tashkentMonthRange } from "../src/lib/datetime.ts"
import { uzCollator } from "../src/lib/text.ts"
import { CenterActivity } from "../src/modules/centers/center-activity.model.ts"
import { Center } from "../src/modules/centers/center.model.ts"
import { ItTask } from "../src/modules/infrastructure/it-task.model.ts"
import { LeadActivity } from "../src/modules/sales/lead-activity.model.ts"
import { Lead } from "../src/modules/sales/lead.model.ts"
import { apiClient } from "./helpers/api.ts"
import { startTestMongo, type TestMongo } from "./helpers/mongo.ts"
import { listen, silentLogger, type TestServer } from "./helpers/server.ts"

const DEMO_DIR = fileURLToPath(new URL("../../crm-sotuv-paneli/demo-data", import.meta.url))

const SALES1_ID = "65a000000000000000000003"
const SALES2_ID = "65a000000000000000000004"
const WON_LEAD = "6a0071f8e8dc0d42a8e5a7aa" // sotuv1, Ziyo Nur — sotilgan
const ORZU = "6af71698d1dbfa02446dcf9e" // sotuv1, demo
const OYDIN = "6ae09f08816bd09023b020fa" // sotuv1, negotiation
const PRESTIJ = "6b040d5825b448cdeafc4ab3" // sotuv1, contacted

type Json = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any

let mongo: TestMongo
let server: TestServer
let api: ReturnType<typeof apiClient>
const tokens: Record<"director" | "it" | "sales1" | "sales2", string> = { director: "", it: "", sales1: "", sales2: "" }

const get = (path: string, token = tokens.sales1) => api.call<Json>("GET", path, { token })
const send = (method: string, path: string, body: unknown, token = tokens.sales1) => api.call<Json>(method, path, { token, body })

const leadInput = () => ({
  centerName: "  Yangi Ufq ",
  contactName: "Nodira Qosimova",
  phone: "00 777 66 55",
  city: "Jizzax",
  source: "instagram",
  dealAmount: 30_000_000,
  nextAction: { text: "Qayta qo'ng'iroq", dueAt: "2026-12-05T18:59:59.999Z" },
  notes: "",
})

const service = { startDate: "2026-12-01T00:00:00.000Z", endDate: "2027-12-01T00:00:00.000Z" }

before(async () => {
  mongo = await startTestMongo()
  await connectMongo({ uri: mongo.uri, dbName: "crm_sales_test", logger: silentLogger, autoIndex: false })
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

describe("ruxsatlar va ko'rinish doirasi", () => {
  it("kirmagan — 401, IT — 403; direktor hammasini, menejer faqat o'zinikini ko'radi", async () => {
    assert.equal((await api.call("GET", "/api/leads")).status, 401)
    assert.equal((await get("/api/leads", tokens.it)).status, 403)
    assert.equal((await get("/api/leads", tokens.director)).body.total, 39)
    const own = (await get("/api/leads?pageSize=100")).body
    assert.equal(own.total, 14)
    assert.ok(own.items.every((lead: Json) => lead.managerId === SALES1_ID && lead.managerName.length > 0))
  })

  it("boshqa menejerning lidi — 404 (o'qish ham, o'zgartirish ham); direktor o'zgartira olmaydi — 403", async () => {
    assert.equal((await get(`/api/leads/${ORZU}`, tokens.sales2)).status, 404)
    assert.equal((await get(`/api/leads/${ORZU}/activities`, tokens.sales2)).status, 404)
    assert.equal((await send("PATCH", `/api/leads/${ORZU}`, { city: "Xiva" }, tokens.sales2)).status, 404)
    assert.equal((await get(`/api/leads/${ORZU}`, tokens.director)).status, 200)
    assert.equal((await send("PATCH", `/api/leads/${ORZU}`, { city: "Xiva" }, tokens.director)).status, 403)
    assert.equal((await send("POST", "/api/leads", leadInput(), tokens.director)).status, 403)
    assert.equal((await get("/api/leads/manager-stats")).status, 403)
    assert.equal((await get("/api/leads/yoq")).status, 404)
  })

  it("menejer filtri doiradan chiqara olmaydi", async () => {
    assert.equal((await get(`/api/leads?managerId=${SALES2_ID}`)).body.total, 0)
    assert.equal((await get(`/api/leads?managerId=${SALES2_ID}`, tokens.director)).body.total, 13)
  })
})

describe("ro'yxat", () => {
  it("standart — bosqich o'zgargan sana bo'yicha, yangisi birinchi", async () => {
    const dates = (await get("/api/leads?pageSize=100")).body.items.map((lead: Json) => lead.stageChangedAt)
    assert.deepEqual(dates, [...dates].sort().reverse())
  })

  it("nom — o'zbek alifbosi; summa va keyingi qadam — bo'shlari oxirida", async () => {
    const names = (await get("/api/leads?sortBy=centerName&pageSize=100", tokens.director)).body.items.map((l: Json) => l.centerName)
    assert.deepEqual(names, [...names].sort(uzCollator.compare))

    for (const order of ["asc", "desc"]) {
      const amounts = (await get(`/api/leads?sortBy=dealAmount&sortOrder=${order}&pageSize=100`)).body.items.map(
        (l: Json) => l.dealAmount
      )
      const filled = amounts.filter((value: number | null) => value !== null)
      assert.deepEqual(amounts.slice(filled.length), Array(amounts.length - filled.length).fill(null), order)
      assert.deepEqual(filled, [...filled].sort((a, b) => (order === "asc" ? a - b : b - a)))
    }
    const due = (await get("/api/leads?sortBy=nextActionDueAt&pageSize=100")).body.items.map((l: Json) => l.nextAction?.dueAt ?? null)
    const withDue = due.filter(Boolean)
    assert.deepEqual(withDue, [...withDue].sort())
    assert.ok(due.slice(withDue.length).every((value: string | null) => value === null))
  })

  it("filtrlar: bosqich, manba, bugungi ishlar; qidiruv apostrof farqsiz", async () => {
    assert.equal((await get("/api/leads?stage=won")).body.total, 5)
    const before = new Date(Date.now() + 2 * 86_400_000).toISOString()
    const today = (await get(`/api/leads?nextActionBefore=${encodeURIComponent(before)}&pageSize=100`)).body.items as Json[]
    assert.ok(today.length > 0)
    for (const lead of today) {
      assert.ok(["new", "contacted", "demo", "negotiation"].includes(lead.stage))
      assert.ok(Date.parse(lead.nextAction.dueAt) <= Date.parse(before))
    }
    assert.equal((await get(`/api/leads?stage=won&nextActionBefore=${encodeURIComponent(before)}`)).body.total, 0)
    assert.deepEqual((await get(`/api/leads?search=${encodeURIComponent("ilm yo'li")}`)).body.items.map((l: Json) => l.centerName), [
      "Ilm Yo‘li",
    ])
    assert.equal((await get("/api/leads?search=148 29")).body.items[0].centerName, "Orzu")
    const bad = await get("/api/leads?stage=paid&sortBy=phone&nextActionBefore=ertaga")
    assert.deepEqual(bad.body.fieldErrors, { stage: "invalid", sortBy: "invalid", nextActionBefore: "invalid" })
  })
})

describe("statistika", () => {
  it("bosqichlar, voronka summasi, konversiya, muddati o'tgan qadamlar — kalendar kuni bo'yicha", async () => {
    const { body } = await get("/api/leads/stats")
    assert.deepEqual(body.byStage, { new: 2, contacted: 2, demo: 2, negotiation: 1, won: 5, lost: 2 })
    assert.equal(body.conversionRate, 71.4)

    const leads = await Lead.find({ managerId: new Types.ObjectId(SALES1_ID) }).lean()
    const open = leads.filter((lead) => ["new", "contacted", "demo", "negotiation"].includes(lead.stage))
    assert.equal(body.pipelineValue, open.reduce((sum, lead) => sum + (lead.dealAmount ?? 0), 0))
    const today = startOfTashkentDay()
    assert.equal(body.overdueActions, open.filter((lead) => lead.nextAction && lead.nextAction.dueAt < today).length)
    const month = tashkentMonthRange()
    const won = leads.filter((lead) => lead.stage === "won" && lead.stageChangedAt >= month.start && lead.stageChangedAt < month.end)
    assert.equal(body.wonThisMonth, won.length)

    assert.deepEqual((await get("/api/leads/stats", tokens.director)).body.byStage, {
      new: 6,
      contacted: 6,
      demo: 5,
      negotiation: 4,
      won: 13,
      lost: 5,
    })
  })

  it("menejerlar bo'yicha (direktor): har bir sotuv menejeri, shu oy eng ko'p sotgan birinchi", async () => {
    const { body } = await get("/api/leads/manager-stats", tokens.director)
    assert.equal(body.length, 3)
    const score = (item: Json) => item.wonAmountThisMonth * 1000 + item.wonThisMonth
    assert.deepEqual(body.map(score), body.map(score).sort((a: number, b: number) => b - a))
    const sales1 = body.find((item: Json) => item.managerId === SALES1_ID)
    assert.deepEqual([sales1.openLeads, sales1.conversionRate], [7, 71.4])
  })
})

describe("lid yaratish va tahrirlash", () => {
  it("yangi lid: o'ziga biriktiriladi, bosqich — yangi, telefon bir ko'rinishga", async () => {
    const { status, body } = await send("POST", "/api/leads", { ...leadInput(), stage: "won", managerId: SALES2_ID })
    assert.equal(status, 201)
    assert.deepEqual(
      [body.centerName, body.phone, body.stage, body.managerId, body.notes, body.convertedCenterId],
      ["Yangi Ufq", "+998 00 777 66 55", "new", SALES1_ID, null, null]
    )
    assert.equal(body.nextAction.dueAt, "2026-12-05T18:59:59.999Z")
  })

  it("maydon xatolari panel kodlari bilan", async () => {
    const empty = await send("POST", "/api/leads", {})
    assert.deepEqual(empty.body.fieldErrors, {
      centerName: "required",
      contactName: "required",
      phone: "required",
      city: "required",
      source: "required",
    })
    const bad = await send("POST", "/api/leads", {
      ...leadInput(),
      phone: "123",
      source: "tv",
      dealAmount: -5,
      nextAction: { text: "Qo'ng'iroq", dueAt: "ertaga" },
    })
    assert.deepEqual(bad.body.fieldErrors, {
      phone: "invalid",
      source: "invalid",
      dealAmount: "invalid",
      "nextAction.dueAt": "invalid",
    })
  })

  it("tahrirlash: faqat berilgan maydonlar; bosqichni tana orqali o'zgartirib bo'lmaydi", async () => {
    const reply = await send("PATCH", `/api/leads/${PRESTIJ}`, { dealAmount: 25_000_000, nextAction: null, stage: "won" })
    assert.equal(reply.status, 200)
    assert.deepEqual([reply.body.dealAmount, reply.body.nextAction, reply.body.stage], [25_000_000, null, "contacted"])
  })
})

describe("bosqichlar", () => {
  it("bosqich o'zgaradi va tarixga yoziladi; o'sha bosqich — o'zgarishsiz", async () => {
    const reply = await send("POST", `/api/leads/${ORZU}/stage`, { stage: "negotiation" })
    assert.deepEqual([reply.status, reply.body.stage], [200, "negotiation"])
    const again = await send("POST", `/api/leads/${ORZU}/stage`, { stage: "negotiation" })
    assert.equal(again.body.stageChangedAt, reply.body.stageChangedAt)
    const changes = await LeadActivity.find({ leadId: new Types.ObjectId(ORZU), type: "stage_change" }).sort({ _id: -1 }).lean()
    assert.equal(changes[0]!.text, "negotiation")
    assert.equal(changes.filter((a) => a.text === "negotiation").length >= 1, true)
  })

  it("rad etish: sabab majburiy, keyingi qadam tozalanadi; qayta ochilganda sabab tozalanadi", async () => {
    const noReason = await send("POST", `/api/leads/${OYDIN}/stage`, { stage: "lost", lostReason: "  " })
    assert.deepEqual(noReason.body, { code: "validation", fieldErrors: { lostReason: "required" } })
    const lost = await send("POST", `/api/leads/${OYDIN}/stage`, { stage: "lost", lostReason: " Narx qimmat " })
    assert.deepEqual([lost.body.stage, lost.body.lostReason, lost.body.nextAction], ["lost", "Narx qimmat", null])
    const reopened = await send("POST", `/api/leads/${OYDIN}/stage`, { stage: "contacted" })
    assert.deepEqual([reopened.body.stage, reopened.body.lostReason], ["contacted", null])
  })

  it("'sotildi' bu yo'l bilan emas (400); sotilgan lid bosqichi o'zgarmaydi (409)", async () => {
    assert.deepEqual((await send("POST", `/api/leads/${PRESTIJ}/stage`, { stage: "won" })).body.fieldErrors, { stage: "invalid" })
    assert.equal((await send("POST", `/api/leads/${WON_LEAD}/stage`, { stage: "demo" })).status, 409)
  })
})

describe("sotildi → markaz", () => {
  it("markaz, uning tarixi va IT vazifasi yaratiladi; lid yopiladi va markazga bog'lanadi", async () => {
    const before = await Promise.all([Center.countDocuments(), ItTask.countDocuments()])
    const reply = await send("POST", `/api/leads/${PRESTIJ}/convert`, {
      service,
      website: "https://prestij.test",
      dealAmount: 40_000_000,
    })
    assert.equal(reply.status, 200)
    const { lead, center } = reply.body
    assert.deepEqual(
      [lead.stage, lead.convertedCenterId, lead.dealAmount, lead.nextAction],
      ["won", center._id, 40_000_000, null]
    )
    assert.deepEqual([center.name, center.website, center.business.managerId, center.business.leadId], [
      "Prestij",
      "https://prestij.test",
      SALES1_ID,
      PRESTIJ,
    ])
    assert.equal(center.contact.phone, "+998 00 862 06 34")
    assert.deepEqual(await Promise.all([Center.countDocuments(), ItTask.countDocuments()]), [before[0] + 1, before[1] + 1])
    const task = await ItTask.findOne({ centerId: new Types.ObjectId(center._id as string) }).lean()
    assert.equal(task!.title, "Prestij uchun server va domenni sozlash")
    assert.equal(await CenterActivity.countDocuments({ centerId: new Types.ObjectId(center._id as string), kind: "created" }), 1)

    const twice = await send("POST", `/api/leads/${PRESTIJ}/convert`, { service, website: null, dealAmount: null })
    assert.equal(twice.status, 409)
  })

  it("noto'g'ri muddat yoki sayt — 400 va hech narsa yozilmaydi; boshqa rol — 403", async () => {
    const before = await Promise.all([Center.countDocuments(), ItTask.countDocuments(), LeadActivity.countDocuments()])
    const bad = await send("POST", `/api/leads/${ORZU}/convert`, {
      service: { startDate: service.endDate, endDate: service.startDate },
      website: "sayt",
      dealAmount: null,
    })
    assert.deepEqual(bad.body.fieldErrors, { "service.endDate": "date_order", website: "invalid" })
    assert.equal((await send("POST", `/api/leads/${ORZU}/convert`, { service }, tokens.director)).status, 403)
    assert.equal((await send("POST", `/api/leads/${ORZU}/convert`, { service }, tokens.sales2)).status, 404)
    assert.deepEqual(await Promise.all([Center.countDocuments(), ItTask.countDocuments(), LeadActivity.countDocuments()]), before)
    assert.equal((await get(`/api/leads/${ORZU}`)).body.stage, "negotiation")
  })

  it("bir vaqtda ikki so'rov — faqat bittasi markaz yaratadi", async () => {
    const before = await Center.countDocuments()
    const replies = await Promise.all([
      send("POST", `/api/leads/${ORZU}/convert`, { service, website: null, dealAmount: null }),
      send("POST", `/api/leads/${ORZU}/convert`, { service, website: null, dealAmount: null }),
    ])
    assert.deepEqual(replies.map((reply) => reply.status).sort(), [200, 409])
    assert.equal(await Center.countDocuments(), before + 1)
  })
})

describe("faoliyat", () => {
  it("izoh qo'shiladi (muallif ismi bilan), ro'yxat — yangisi birinchi", async () => {
    const lead = await Lead.findOne({ managerId: new Types.ObjectId(SALES1_ID), stage: "new" }).lean()
    const id = lead!._id.toHexString()
    const added = await send("POST", `/api/leads/${id}/activities`, { type: "call", text: "  Qo'ng'iroq qilindi " })
    assert.equal(added.status, 201)
    assert.deepEqual([added.body.type, added.body.text, added.body.authorName.length > 0], ["call", "Qo'ng'iroq qilindi", true])

    const list = (await get(`/api/leads/${id}/activities`)).body as Json[]
    assert.equal(list[0]!._id, added.body._id)
    const dates = list.map((item) => item.createdAt)
    assert.deepEqual(dates, [...dates].sort().reverse())
    assert.ok(Date.parse((await get(`/api/leads/${id}`)).body.updatedAt) >= Date.parse(added.body.createdAt))
  })

  it("bosqich turi qo'lda qo'shilmaydi; bo'sh matn — 400; direktor — 403", async () => {
    const bad = await send("POST", `/api/leads/${ORZU}/activities`, { type: "stage_change", text: "  " })
    assert.deepEqual(bad.body.fieldErrors, { type: "invalid", text: "required" })
    assert.equal((await send("POST", `/api/leads/${ORZU}/activities`, { type: "note", text: "salom" }, tokens.director)).status, 403)
  })
})

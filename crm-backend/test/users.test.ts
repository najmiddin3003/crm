/**
 * Xodimlar API — haqiqiy MongoDB va demo ma'lumotlar bilan.
 * Demo: 6 xodim — direktor, IT, 3 sotuv menejeri, bloklangan IT (it2). Testlar ketma-ket ishlaydi
 * va holat o'zgaradi (yangi xodimlar, bloklash, huquq topshirish).
 */
import assert from "node:assert/strict"
import { after, before, describe, it } from "node:test"
import { fileURLToPath } from "node:url"

import { createApp } from "../src/app.ts"
import { connectMongo, disconnectMongo } from "../src/db/mongo.ts"
import { DEMO_PASSWORD, loadDemoData, seedDatabase } from "../src/db/seed.ts"
import { hashPassword } from "../src/modules/auth/password.ts"
import { Session } from "../src/modules/auth/session.model.ts"
import { Center } from "../src/modules/centers/center.model.ts"
import { Lead } from "../src/modules/sales/lead.model.ts"
import { StaffActivity } from "../src/modules/users/staff-activity.model.ts"
import { User } from "../src/modules/users/user.model.ts"
import { apiClient } from "./helpers/api.ts"
import { startTestMongo, type TestMongo } from "./helpers/mongo.ts"
import { listen, silentLogger, type TestServer } from "./helpers/server.ts"

const DEMO_DIR = fileURLToPath(new URL("../../crm-sotuv-paneli/demo-data", import.meta.url))

const DIRECTOR_ID = "65a000000000000000000001"
const IT_ID = "65a000000000000000000002"
const SALES1_ID = "65a000000000000000000003"
const SALES3_ID = "65a000000000000000000005"
const BLOCKED_IT_ID = "65a000000000000000000006"
const MISSING_ID = "6a0000000000000000000000"

type Json = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any

let mongo: TestMongo
let server: TestServer
let api: ReturnType<typeof apiClient>
const tokens: Record<"director" | "it" | "sales1" | "sales3", string> = { director: "", it: "", sales1: "", sales3: "" }

const get = (path: string, token = tokens.director) => api.call<Json>("GET", path, { token })
const send = (method: string, path: string, body: unknown, token = tokens.director) =>
  api.call<Json>(method, path, { token, body })

const newUser = (overrides: Json = {}) => ({
  fullName: "  Dilshod Karimov ",
  email: "Dilshod@Demo.test",
  phone: "00 123 45 67",
  role: "sales",
  ...overrides,
})

/** Yangi xodimga parol qo'yish (panelda parol yo'q — testda bazaga to'g'ridan-to'g'ri). */
async function setPassword(id: string) {
  await User.updateOne({ _id: id }, { $set: { passwordHash: await hashPassword(DEMO_PASSWORD) } })
}

const lastActivity = async () => (await get("/api/users/activity?limit=1")).body[0] as Json

before(async () => {
  mongo = await startTestMongo()
  await connectMongo({ uri: mongo.uri, dbName: "crm_users_test", logger: silentLogger, autoIndex: true })
  await seedDatabase(loadDemoData(DEMO_DIR))
  server = await listen(createApp({ logger: silentLogger, checkDb: async () => true }))
  api = apiClient(server.url)
  tokens.director = await api.loginAs("direktor@demo.test")
  tokens.it = await api.loginAs("it@demo.test")
  tokens.sales1 = await api.loginAs("sotuv1@demo.test")
  tokens.sales3 = await api.loginAs("sotuv3@demo.test")
})

after(async () => {
  await server?.close()
  await disconnectMongo()
  await mongo?.stop()
})

describe("ruxsatlar va ro'yxat", () => {
  it("kirmagan — 401, IT va sotuv — 403, direktor — 200; huquq holati IT'ga ham yopiq", async () => {
    assert.equal((await api.call("GET", "/api/users")).status, 401)
    assert.equal((await get("/api/users", tokens.it)).status, 403)
    assert.equal((await get("/api/users", tokens.sales1)).status, 403)
    assert.equal((await get("/api/staff-access", tokens.it)).status, 403)
    assert.equal((await send("POST", "/api/users", newUser(), tokens.sales1)).status, 403)
    assert.equal((await get("/api/users")).status, 200)
  })

  it("standart — ism bo'yicha (o'zbek alifbosi), parol xeshi hech qachon chiqmaydi", async () => {
    const { body } = await get("/api/users")
    assert.equal(body.total, 6)
    assert.deepEqual(
      body.items.map((user: Json) => user.fullName),
      ["Bekzod Ergashev", "Javohir Toshmatov", "Madina Yusupova", "Nilufar Qodirova", "Otabek Rahimov", "Sardor Aliyev"]
    )
    assert.ok(body.items.every((user: Json) => !("passwordHash" in user)))
    assert.ok(!("passwordHash" in (await get(`/api/users/${DIRECTOR_ID}`)).body))
  })

  it("filtrlar: rol, holat, isActive, qidiruv (telefon, email)", async () => {
    const ids = async (query: string) => (await get(`/api/users?${query}`)).body.items.map((user: Json) => user._id)
    assert.deepEqual(await ids("status=blocked"), [BLOCKED_IT_ID])
    assert.deepEqual(await ids("isActive=false"), [BLOCKED_IT_ID])
    assert.equal((await ids("status=active")).length, 5)
    assert.equal((await ids("status=invited")).length, 0)
    assert.equal((await ids("role=sales")).length, 3)
    assert.deepEqual(await ids(`search=${encodeURIComponent("100 00 05")}`), [SALES3_ID])
    assert.deepEqual(await ids("search=DIREKTOR"), [DIRECTOR_ID])
    assert.equal((await get("/api/users?status=unknown")).status, 400)
    assert.equal((await get("/api/users?isActive=yes")).status, 400)
  })

  it("noto'g'ri yoki yo'q ID — 404", async () => {
    assert.equal((await get("/api/users/abc")).status, 404)
    assert.equal((await get(`/api/users/${MISSING_ID}`)).status, 404)
    assert.equal((await get(`/api/users/${MISSING_ID}/assignments`)).status, 404)
  })

  it("assignments — aktiv markazlar va ochiq lidlar", async () => {
    const { body } = await get(`/api/users/${SALES1_ID}/assignments`)
    assert.deepEqual(body, {
      centers: await Center.countDocuments({ managerId: SALES1_ID, status: "active" }),
      openLeads: await Lead.countDocuments({ managerId: SALES1_ID, stage: { $nin: ["won", "lost"] } }),
    })
    assert.ok(body.centers > 0 && body.openLeads > 0)
  })
})

describe("qo'shish va tahrirlash", () => {
  let createdId = ""

  it("yangi xodim — taklif qilingan (lastLoginAt yo'q), parolsiz kira olmaydi; tarixga yoziladi", async () => {
    const res = await send("POST", "/api/users", { ...newUser(), isActive: false, passwordHash: "x" })
    assert.equal(res.status, 201)
    createdId = res.body._id
    assert.equal(res.body.fullName, "Dilshod Karimov")
    assert.equal(res.body.email, "dilshod@demo.test")
    assert.equal(res.body.phone, "+998 00 123 45 67")
    assert.equal(res.body.isActive, true)
    assert.equal(res.body.lastLoginAt, null)
    assert.ok(!("passwordHash" in res.body))

    const stored = await User.findById(createdId).select("+passwordHash").lean()
    assert.equal(stored!.passwordHash, null)
    assert.equal((await api.call("POST", "/api/auth/login", { body: { email: "dilshod@demo.test", password: "x" } })).status, 401)
    assert.deepEqual((await get("/api/users?status=invited")).body.items.map((user: Json) => user._id), [createdId])

    const activity = await lastActivity()
    assert.equal(activity.kind, "created")
    assert.deepEqual(activity.params, { role: "sales" })
    assert.equal(activity.actorName, "Sardor Aliyev")
    assert.equal(activity.targetName, "Dilshod Karimov")
  })

  it("tekshiruv: ism, email, telefon, rol; band email (katta-kichik harf farqsiz) — 409", async () => {
    const cases: [Json, Json][] = [
      [newUser({ fullName: " Al " }), { fullName: "required" }],
      [newUser({ email: "dilshod@" }), { email: "invalid" }],
      [newUser({ phone: "12345" }), { phone: "invalid" }],
      [newUser({ role: "admin" }), { role: "invalid" }],
    ]
    for (const [body, fieldErrors] of cases) {
      const res = await send("POST", "/api/users", body)
      assert.equal(res.status, 400, JSON.stringify(body))
      assert.deepEqual(res.body.fieldErrors, fieldErrors)
    }
    const duplicate = await send("POST", "/api/users", newUser({ email: "DIREKTOR@demo.test" }))
    assert.equal(duplicate.status, 409)
    assert.deepEqual(duplicate.body.fieldErrors, { email: "duplicate" })
  })

  it("tahrirlash — faqat o'zgargan maydonlar tarixga; band email — 409", async () => {
    const res = await send("PATCH", `/api/users/${createdId}`, { phone: "+998 00 765 43 21", fullName: "Dilshod Karimov" })
    assert.equal(res.status, 200)
    assert.equal(res.body.phone, "+998 00 765 43 21")
    const activity = await lastActivity()
    assert.equal(activity.kind, "updated")
    assert.deepEqual(activity.params, { fields: "phone" })

    const before = await StaffActivity.countDocuments()
    assert.equal((await send("PATCH", `/api/users/${createdId}`, { phone: "00 765 43 21" })).status, 200)
    assert.equal(await StaffActivity.countDocuments(), before, "o'zgarish yo'q — tarixga yozilmaydi")

    const duplicate = await send("PATCH", `/api/users/${createdId}`, { email: "it@demo.test" })
    assert.equal(duplicate.status, 409)
    assert.deepEqual(duplicate.body.fieldErrors, { email: "duplicate" })
  })

  it("rol o'zgarishi tarixga (qaysidan qaysiga); o'z rolini o'zgartirib bo'lmaydi — 409", async () => {
    assert.equal((await send("PATCH", `/api/users/${createdId}`, { role: "it" })).body.role, "it")
    assert.deepEqual((await lastActivity()).params, { from: "sales", to: "it" })

    const self = await send("PATCH", `/api/users/${DIRECTOR_ID}`, { role: "sales" })
    assert.equal(self.status, 409)
    assert.deepEqual(self.body.fieldErrors, { role: "self" })
    // O'zining ismini o'zgartirishi mumkin.
    assert.equal((await send("PATCH", `/api/users/${DIRECTOR_ID}`, { fullName: "Sardor Aliyev" })).status, 200)
  })
})

describe("bloklash", () => {
  it("sabab majburiy; o'zini bloklab bo'lmaydi; yo'q xodim — 404", async () => {
    const short = await send("POST", `/api/users/${SALES3_ID}/block`, { reason: " a " })
    assert.equal(short.status, 400)
    assert.deepEqual(short.body.fieldErrors, { reason: "required" })
    const self = await send("POST", `/api/users/${DIRECTOR_ID}/block`, { reason: "Sinov uchun" })
    assert.equal(self.status, 409)
    assert.deepEqual(self.body.fieldErrors, { isActive: "self" })
    assert.equal((await send("POST", `/api/users/${MISSING_ID}/block`, { reason: "Sinov uchun" })).status, 404)
  })

  it("bloklangan xodim darhol tizimdan chiqadi va kira olmaydi; qayta bloklash — 409", async () => {
    assert.equal((await get("/api/auth/me", tokens.sales3)).status, 200)
    const res = await send("POST", `/api/users/${SALES3_ID}/block`, { reason: "  Ta'tilga chiqdi " })
    assert.equal(res.status, 200)
    assert.equal(res.body.isActive, false)
    assert.equal(res.body.blockedReason, "Ta'tilga chiqdi")
    assert.ok(res.body.blockedAt)
    assert.equal(await Session.countDocuments({ userId: SALES3_ID }), 0)
    assert.equal((await get("/api/auth/me", tokens.sales3)).status, 401)
    assert.equal((await api.call("POST", "/api/auth/login", { body: { email: "sotuv3@demo.test", password: DEMO_PASSWORD } })).status, 403)
    assert.deepEqual((await lastActivity()).params, { reason: "Ta'tilga chiqdi" })
    assert.equal((await send("POST", `/api/users/${SALES3_ID}/block`, { reason: "Yana bir bor" })).status, 409)
  })

  it("blokdan chiqarish — sabab tozalanadi, yana kira oladi; aktivni chiqarish — 409", async () => {
    const res = await send("POST", `/api/users/${SALES3_ID}/unblock`, undefined)
    assert.equal(res.status, 200)
    assert.equal(res.body.isActive, true)
    assert.equal(res.body.blockedReason, null)
    assert.equal((await lastActivity()).kind, "unblocked")
    tokens.sales3 = await api.loginAs("sotuv3@demo.test")
    assert.equal((await send("POST", `/api/users/${SALES3_ID}/unblock`, undefined)).status, 409)
  })

  it("ikki direktor bir vaqtda bir-birini bloklasa — faqat bittasi o'tadi (kamida bitta direktor qoladi)", async () => {
    const second = await send("POST", "/api/users", newUser({ fullName: "Kamola Saidova", email: "kamola@demo.test", role: "director" }))
    assert.equal(second.status, 201)
    await setPassword(second.body._id)
    const secondToken = await api.loginAs("kamola@demo.test")

    const results = await Promise.all([
      send("POST", `/api/users/${second.body._id}/block`, { reason: "Parallel sinov" }),
      send("POST", `/api/users/${DIRECTOR_ID}/block`, { reason: "Parallel sinov" }, secondToken),
    ])
    const statuses = results.map((res) => res.status).sort()
    assert.equal(await User.countDocuments({ role: "director", isActive: true }), 1)
    assert.ok(statuses.includes(200), String(statuses))
    assert.ok(statuses.every((status) => [200, 401, 409].includes(status)), String(statuses))

    // Holatni tiklash: asosiy direktor aktiv, ikkinchisi bloklangan bo'lsin.
    if (!(await User.exists({ _id: DIRECTOR_ID, isActive: true }))) {
      await User.updateOne({ _id: DIRECTOR_ID }, { $set: { isActive: true, blockedReason: null, blockedAt: null } })
      await User.updateOne({ _id: second.body._id }, { $set: { isActive: false, blockedReason: "Sinov", blockedAt: new Date() } })
      tokens.director = await api.loginAs("direktor@demo.test")
    }
  })
})

describe("huquq topshirish", () => {
  it("dastlab hech kimda yo'q; faqat aktiv IT xodimiga topshiriladi", async () => {
    assert.deepEqual((await get("/api/staff-access")).body, {
      delegatedTo: null,
      delegatedToName: null,
      delegatedAt: null,
      delegatedById: null,
      delegatedByName: null,
      permissions: [],
    })
    for (const userId of [SALES1_ID, BLOCKED_IT_ID, MISSING_ID]) {
      const res = await send("PUT", "/api/staff-access", { userId })
      assert.equal(res.status, 400, userId)
      assert.deepEqual(res.body.fieldErrors, { userId: "invalid" })
    }
    assert.equal((await send("DELETE", "/api/staff-access", undefined)).status, 409)
  })

  it("topshirilgach IT xodimi xodimlarni boshqaradi, lekin direktorlarga tegolmaydi va topshira olmaydi", async () => {
    const res = await send("PUT", "/api/staff-access", { userId: IT_ID })
    assert.equal(res.status, 200)
    assert.equal(res.body.delegatedTo, IT_ID)
    assert.equal(res.body.delegatedToName, "Javohir Toshmatov")
    assert.equal(res.body.delegatedByName, "Sardor Aliyev")
    assert.deepEqual(res.body.permissions, ["users:manage"])
    assert.equal((await send("PUT", "/api/staff-access", { userId: IT_ID })).status, 409)

    assert.deepEqual((await get("/api/auth/me", tokens.it)).body.permissions.includes("users:manage"), true)
    assert.equal((await get("/api/users", tokens.it)).status, 200)
    assert.equal((await get("/api/staff-access", tokens.it)).status, 200)
    assert.equal((await send("PUT", "/api/staff-access", { userId: IT_ID }, tokens.it)).status, 403)
    assert.equal((await send("DELETE", "/api/staff-access", undefined, tokens.it)).status, 403)

    assert.equal((await send("PATCH", `/api/users/${DIRECTOR_ID}`, { phone: "00 111 22 33" }, tokens.it)).status, 403)
    assert.equal((await send("POST", `/api/users/${DIRECTOR_ID}/block`, { reason: "Sinov uchun" }, tokens.it)).status, 403)
    assert.equal((await send("PATCH", `/api/users/${SALES1_ID}`, { role: "director" }, tokens.it)).status, 403)
    assert.equal(
      (await send("POST", "/api/users", newUser({ email: "boss@demo.test", role: "director" }), tokens.it)).status,
      403
    )
    const sales = await send("POST", "/api/users", newUser({ fullName: "Aziz Rahmonov", email: "aziz@demo.test" }), tokens.it)
    assert.equal(sales.status, 201)
    assert.equal((await lastActivity()).actorName, "Javohir Toshmatov")
  })

  it("huquq egasining roli o'zgarsa — huquq avtomatik bekor bo'ladi", async () => {
    assert.equal((await send("PATCH", `/api/users/${IT_ID}`, { role: "sales" })).status, 200)
    const [roleChanged, revoked] = (await get("/api/users/activity?limit=2")).body.reverse()
    assert.equal(roleChanged.kind, "role_changed")
    assert.equal(revoked.kind, "access_revoked")
    assert.deepEqual(revoked.params, { auto: "true" })
    assert.equal((await get("/api/staff-access")).body.delegatedTo, null)
    assert.equal((await get("/api/users", tokens.it)).status, 403)
    await send("PATCH", `/api/users/${IT_ID}`, { role: "it" })
  })

  it("boshqa IT xodimiga topshirilsa — avvalgisi almashtiriladi; qaytarib olish", async () => {
    const otherIt = (await send("POST", "/api/users", newUser({ fullName: "Sherzod Nazarov", email: "sherzod@demo.test", role: "it" }))).body
    assert.equal((await send("PUT", "/api/staff-access", { userId: IT_ID })).status, 200)
    const replaced = await send("PUT", "/api/staff-access", { userId: otherIt._id })
    assert.equal(replaced.body.delegatedTo, otherIt._id)
    const [revoked, granted] = (await get("/api/users/activity?limit=2")).body.reverse()
    assert.deepEqual([revoked.kind, revoked.targetId, revoked.params], ["access_revoked", IT_ID, { replaced: "true" }])
    assert.deepEqual([granted.kind, granted.targetId], ["access_granted", otherIt._id])

    const res = await send("DELETE", "/api/staff-access", undefined)
    assert.equal(res.status, 200)
    assert.equal(res.body.delegatedTo, null)
    assert.equal((await lastActivity()).kind, "access_revoked")
  })

  it("huquq egasi bloklansa ham avtomatik bekor bo'ladi", async () => {
    await send("PUT", "/api/staff-access", { userId: IT_ID })
    assert.equal((await send("POST", `/api/users/${IT_ID}/block`, { reason: "Sinov uchun" })).status, 200)
    assert.equal((await get("/api/staff-access")).body.delegatedTo, null)
    assert.deepEqual((await lastActivity()).params, { auto: "true" })
    await send("POST", `/api/users/${IT_ID}/unblock`, undefined)
  })
})

describe("tarix", () => {
  it("eng yangisi birinchi, nomlar bilan; limit 1–100", async () => {
    const list = (await get("/api/users/activity")).body as Json[]
    assert.equal(list.length, 20)
    const dates = list.map((item) => item.createdAt)
    assert.deepEqual(dates, [...dates].sort().reverse())
    assert.ok(list.every((item) => item.actorName && item.targetName))
    assert.equal((await get("/api/users/activity?limit=500")).body.length, Math.min(await StaffActivity.countDocuments(), 100))
    assert.equal((await get("/api/users/activity?limit=0")).body.length, 1)
  })
})

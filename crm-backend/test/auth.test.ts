/**
 * Auth — haqiqiy MongoDB va demo ma'lumotlar bilan (parol: demo1234).
 */
import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import { after, afterEach, before, beforeEach, describe, it } from "node:test"
import { fileURLToPath } from "node:url"

import express from "express"

import { createApp } from "../src/app.ts"
import { ROLE_PERMISSIONS } from "../src/config/rbac.ts"
import { connectMongo, disconnectMongo } from "../src/db/mongo.ts"
import { DEMO_PASSWORD, loadDemoData, seedDatabase } from "../src/db/seed.ts"
import { errorHandler } from "../src/http/error-handler.ts"
import { LoginAttempt } from "../src/modules/auth/login-attempt.model.ts"
import { createLoginLimiter } from "../src/modules/auth/login-limiter.ts"
import { requireAuth, requirePermission, sessionMiddleware } from "../src/modules/auth/middleware.ts"
import { Session } from "../src/modules/auth/session.model.ts"
import { resolveSession, SESSION_IDLE_MS, SESSION_MAX_MS } from "../src/modules/auth/session.ts"
import { STAFF_ACCESS_ID, StaffAccess } from "../src/modules/users/staff-access.model.ts"
import { User } from "../src/modules/users/user.model.ts"
import { startTestMongo, type TestMongo } from "./helpers/mongo.ts"
import { listen, silentLogger, type TestServer } from "./helpers/server.ts"

const DEMO_DIR = fileURLToPath(new URL("../../crm-sotuv-paneli/demo-data", import.meta.url))
const MINUTE_MS = 60_000
const LIMITS = { windowMs: 15 * MINUTE_MS, perAccount: 3, perIp: 6, perEmail: 5 }

let mongo: TestMongo
let server: TestServer

interface Reply {
  status: number
  body: Record<string, unknown> | null
  token: string | null
  setCookie: string[]
  headers: Headers
}

async function call(method: string, path: string, options: { body?: unknown; token?: string | null; base?: string } = {}) {
  const headers: Record<string, string> = {}
  if (options.body !== undefined) headers["Content-Type"] = "application/json"
  if (options.token) headers.Cookie = `crm_session=${options.token}`
  const response = await fetch(`${options.base ?? server.url}${path}`, {
    method,
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  })
  const text = await response.text()
  const setCookie = response.headers.getSetCookie()
  const token = setCookie.map((line) => /^crm_session=([^;]*)/.exec(line)?.[1]).find((value) => value !== undefined)
  return {
    status: response.status,
    body: text ? (JSON.parse(text) as Record<string, unknown>) : null,
    token: token ?? null,
    setCookie,
    headers: response.headers,
  } satisfies Reply
}

const login = (email: string, password = DEMO_PASSWORD, token?: string | null) =>
  call("POST", "/api/auth/login", { body: { email, password }, token })

const sessionId = (token: string) => createHash("sha256").update(token).digest("hex")

before(async () => {
  mongo = await startTestMongo()
  await connectMongo({ uri: mongo.uri, dbName: "crm_auth_test", logger: silentLogger, autoIndex: false })
  await seedDatabase(loadDemoData(DEMO_DIR))
  const app = createApp({ logger: silentLogger, checkDb: async () => true, loginLimiter: createLoginLimiter(LIMITS) })
  server = await listen(app)
})

after(async () => {
  await server?.close()
  await disconnectMongo()
  await mongo?.stop()
})

beforeEach(async () => {
  await LoginAttempt.deleteMany({})
})

describe("POST /api/auth/login", () => {
  it("direktor kiradi: SessionUser, httpOnly cookie, lastLoginAt yangilanadi (updatedAt emas)", async () => {
    const before = await User.findOne({ email: "direktor@demo.test" }).lean()
    const reply = await login("direktor@demo.test")
    assert.equal(reply.status, 200)
    assert.deepEqual(reply.body, {
      _id: before!._id.toHexString(),
      fullName: before!.fullName,
      email: "direktor@demo.test",
      role: "director",
      permissions: [...ROLE_PERMISSIONS.director],
    })

    assert.ok(reply.token, "cookie o'rnatilmadi")
    assert.match(reply.token, /^[A-Za-z0-9_-]{43}$/)
    const cookie = reply.setCookie.find((line) => line.startsWith("crm_session="))!
    assert.match(cookie, /; HttpOnly/i)
    assert.match(cookie, /; SameSite=Lax/i)
    assert.match(cookie, /; Path=\//i)
    assert.doesNotMatch(cookie, /; Secure/i, "lokal (http) — Secure yo'q")

    const afterLogin = await User.findById(before!._id).lean()
    assert.ok(afterLogin!.lastLoginAt && afterLogin!.lastLoginAt > before!.updatedAt)
    assert.equal(afterLogin!.updatedAt.getTime(), before!.updatedAt.getTime())
  })

  it("bazada token emas, uning xeshi saqlanadi", async () => {
    const { token } = await login("it@demo.test")
    assert.equal(await Session.countDocuments({ _id: token }), 0)
    const session = await Session.findById(sessionId(token!)).lean()
    assert.ok(session)
    assert.equal(session.ip, "127.0.0.1")
  })

  it("email katta harf va bo'shliq bilan ham qabul qilinadi", async () => {
    const reply = await login("  Sotuv1@Demo.TEST ")
    assert.equal(reply.status, 200)
    assert.equal(reply.body?.role, "sales")
  })

  it("noto'g'ri parol va noma'lum email — bir xil 401, cookie yo'q", async () => {
    const wrongPassword = await login("direktor@demo.test", "demo12345")
    const unknownEmail = await login("yoq@demo.test")
    for (const reply of [wrongPassword, unknownEmail]) {
      assert.equal(reply.status, 401)
      assert.deepEqual(reply.body, { code: "unauthorized" })
      assert.equal(reply.token, null)
    }
  })

  it("bloklangan xodim: to'g'ri parol — 403, noto'g'ri — 401 (bloklangani oshkor bo'lmaydi)", async () => {
    assert.deepEqual((await login("it2@demo.test")).body, { code: "forbidden" })
    assert.equal((await login("it2@demo.test")).status, 403)
    assert.equal((await login("it2@demo.test", "notogri")).status, 401)
  })

  it("parol o'rnatilmagan hisob bilan kirib bo'lmaydi", async () => {
    const user = await User.findOne({ email: "sotuv3@demo.test" }).select("+passwordHash").lean()
    await User.updateOne({ _id: user!._id }, { $set: { passwordHash: null } })
    try {
      assert.equal((await login("sotuv3@demo.test")).status, 401)
    } finally {
      await User.updateOne({ _id: user!._id }, { $set: { passwordHash: user!.passwordHash } })
    }
  })

  it("noto'g'ri so'rov — 400 va maydon xatolari", async () => {
    const empty = await call("POST", "/api/auth/login", { body: {} })
    assert.deepEqual(empty.body, { code: "validation", fieldErrors: { email: "required", password: "required" } })
    const invalid = await call("POST", "/api/auth/login", { body: { email: "pochta", password: "x".repeat(257) } })
    assert.deepEqual(invalid.body, { code: "validation", fieldErrors: { email: "invalid", password: "invalid" } })
  })

  it("passwordHash hech qayerda chiqmaydi", async () => {
    const reply = await login("direktor@demo.test")
    assert.ok(!JSON.stringify(reply.body).includes("scrypt"))
    const me = await call("GET", "/api/auth/me", { token: reply.token })
    assert.ok(!JSON.stringify(me.body).includes("scrypt"))
    const doc = await User.findOne({ email: "direktor@demo.test" }).select("+passwordHash")
    assert.ok(doc?.passwordHash?.startsWith("scrypt$"))
    assert.ok(!("passwordHash" in JSON.parse(JSON.stringify(doc))))
  })
})

describe("GET /api/auth/me va POST /api/auth/logout", () => {
  it("cookie'siz yoki soxta cookie bilan — 401", async () => {
    assert.deepEqual((await call("GET", "/api/auth/me")).body, { code: "unauthorized" })
    const fake = await call("GET", "/api/auth/me", { token: "A".repeat(43) })
    assert.equal(fake.status, 401)
    assert.ok(fake.setCookie.some((line) => /^crm_session=;/.test(line)), "eskirgan cookie tozalanadi")
    assert.equal((await call("GET", "/api/auth/me", { token: "qisqa" })).status, 401)
  })

  it("har rol o'z ruxsatlarini oladi", async () => {
    for (const [email, role] of [
      ["direktor@demo.test", "director"],
      ["it@demo.test", "it"],
      ["sotuv2@demo.test", "sales"],
    ] as const) {
      const { token } = await login(email)
      const me = await call("GET", "/api/auth/me", { token })
      assert.equal(me.status, 200)
      assert.equal(me.body?.role, role)
      assert.deepEqual(me.body?.permissions, [...ROLE_PERMISSIONS[role]])
    }
  })

  it("logout: 204, sessiya o'chadi, cookie tozalanadi; eski cookie endi ishlamaydi", async () => {
    const { token } = await login("sotuv1@demo.test")
    const logout = await call("POST", "/api/auth/logout", { token })
    assert.equal(logout.status, 204)
    assert.ok(logout.setCookie.some((line) => /^crm_session=;/.test(line)))
    assert.equal(await Session.countDocuments({ _id: sessionId(token!) }), 0)
    assert.equal((await call("GET", "/api/auth/me", { token })).status, 401)
    assert.equal((await call("POST", "/api/auth/logout")).status, 204, "sessiyasiz ham 204")
  })

  it("qayta kirish shu brauzerdagi eski sessiyani bekor qiladi", async () => {
    const first = await login("sotuv1@demo.test")
    const second = await login("sotuv2@demo.test", DEMO_PASSWORD, first.token)
    assert.equal(await Session.countDocuments({ _id: sessionId(first.token!) }), 0)
    assert.equal((await call("GET", "/api/auth/me", { token: second.token })).body?.email, "sotuv2@demo.test")
  })

  it("sessiya davomida bloklangan xodim — keyingi so'rovda 401, sessiya o'chadi", async () => {
    const { token } = await login("sotuv3@demo.test")
    await User.updateOne({ email: "sotuv3@demo.test" }, { $set: { isActive: false } })
    try {
      assert.equal((await call("GET", "/api/auth/me", { token })).status, 401)
      assert.equal(await Session.countDocuments({ _id: sessionId(token!) }), 0)
    } finally {
      await User.updateOne({ email: "sotuv3@demo.test" }, { $set: { isActive: true } })
    }
  })

  it("muddati o'tgan sessiya — 401 va o'chiriladi", async () => {
    const { token } = await login("it@demo.test")
    await Session.updateOne({ _id: sessionId(token!) }, { $set: { expiresAt: new Date(Date.now() - 1000) } })
    assert.equal((await call("GET", "/api/auth/me", { token })).status, 401)
    assert.equal(await Session.countDocuments({ _id: sessionId(token!) }), 0)
  })

  it("topshirilgan huquq: IT xodimiga users:manage qo'shiladi, olib qo'yilsa — yo'qoladi", async () => {
    const it = await User.findOne({ email: "it@demo.test" }).lean()
    const { token } = await login("it@demo.test")
    await StaffAccess.updateOne({ _id: STAFF_ACCESS_ID }, { $set: { delegatedTo: it!._id } })
    try {
      const me = await call("GET", "/api/auth/me", { token })
      assert.ok((me.body?.permissions as string[]).includes("users:manage"))
    } finally {
      await StaffAccess.updateOne({ _id: STAFF_ACCESS_ID }, { $set: { delegatedTo: null } })
    }
    const me = await call("GET", "/api/auth/me", { token })
    assert.ok(!(me.body?.permissions as string[]).includes("users:manage"))
  })
})

describe("sessiya muddati", () => {
  it("faol bo'lsa uzayadi, lekin kirgandan keyin 30 kundan oshmaydi", async () => {
    const { token } = await login("direktor@demo.test")
    const id = sessionId(token!)
    const created = (await Session.findById(id).lean())!

    const later = new Date(created.createdAt.getTime() + 10 * MINUTE_MS)
    assert.ok(await resolveSession(token!, later))
    const touched = (await Session.findById(id).lean())!
    assert.equal(touched.lastSeenAt.getTime(), later.getTime())
    assert.equal(touched.expiresAt.getTime(), later.getTime() + SESSION_IDLE_MS)

    const nearEnd = new Date(created.createdAt.getTime() + SESSION_MAX_MS - 2 * 24 * 60 * MINUTE_MS)
    await Session.updateOne({ _id: id }, { $set: { expiresAt: new Date(nearEnd.getTime() + MINUTE_MS) } })
    assert.ok(await resolveSession(token!, nearEnd))
    const capped = (await Session.findById(id).lean())!
    assert.equal(capped.expiresAt.getTime(), created.createdAt.getTime() + SESSION_MAX_MS)

    assert.equal(await resolveSession(token!, new Date(capped.expiresAt.getTime() + 1)), null)
  })

  it("seed --reset barcha sessiyalarni o'chiradi", async () => {
    await login("direktor@demo.test")
    assert.ok((await Session.countDocuments()) > 0)
    await seedDatabase(loadDemoData(DEMO_DIR), { reset: true })
    assert.equal(await Session.countDocuments(), 0)
    assert.equal((await login("direktor@demo.test")).status, 200)
  })
})

describe("login urinishlari cheklovi", () => {
  it("bitta email'ga ko'p xato — 429 va Retry-After, to'g'ri parol ham rad; boshqa email ishlaydi", async () => {
    for (let i = 0; i < LIMITS.perAccount; i++) assert.equal((await login("sotuv1@demo.test", "xato")).status, 401)
    const blocked = await login("sotuv1@demo.test")
    assert.equal(blocked.status, 429)
    assert.deepEqual(blocked.body, { code: "too_many_requests" })
    const retryAfter = Number(blocked.headers.get("retry-after"))
    assert.ok(retryAfter >= 1 && retryAfter <= LIMITS.windowMs / 1000, String(retryAfter))
    assert.equal(blocked.token, null)
    assert.equal((await login("sotuv2@demo.test")).status, 200)
  })

  it("muvaffaqiyatli kirish email hisoblagichini tozalaydi", async () => {
    for (let i = 0; i < LIMITS.perAccount - 1; i++) await login("sotuv2@demo.test", "xato")
    assert.equal((await login("sotuv2@demo.test")).status, 200)
    for (let i = 0; i < LIMITS.perAccount - 1; i++) await login("sotuv2@demo.test", "xato")
    assert.equal((await login("sotuv2@demo.test")).status, 200)
  })

  it("bitta IP'dan turli email'lar bilan ko'p xato — 429", async () => {
    for (let i = 0; i < LIMITS.perIp; i++) assert.equal((await login(`yoq${i}@demo.test`, "xato")).status, 401)
    assert.equal((await login("direktor@demo.test")).status, 429)
  })

  it("parallel yuborilgan urinishlar ham chegaradan o'tmaydi (parol faqat chegaragacha tekshiriladi)", async () => {
    const replies = await Promise.all(Array.from({ length: LIMITS.perAccount * 4 }, () => login("sotuv3@demo.test", "xato")))
    const statuses = replies.map((reply) => reply.status)
    // Hisoblagichlar (hisob, IP, email) alohida oshadi: parallel so'rovlarda IP yoki email chegarasi
    // ba'zan avvalroq yopiladi — o'tganlar chegaradan KAM bo'lishi mumkin, ko'p — hech qachon.
    const passed = statuses.filter((status) => status === 401).length
    assert.ok(passed <= LIMITS.perAccount, statuses.join(","))
    assert.equal(statuses.filter((status) => status === 429).length, statuses.length - passed, statuses.join(","))
    assert.equal((await login("sotuv3@demo.test")).status, 429)
  })

  describe("proxy orqasida (har xil IP)", () => {
    let proxied: TestServer
    before(async () => {
      const app = createApp({ logger: silentLogger, checkDb: async () => true, trustProxy: 1, loginLimiter: createLoginLimiter(LIMITS) })
      proxied = await listen(app)
    })
    after(async () => {
      await proxied?.close()
    })

    const loginFrom = async (ip: string, email: string, password = DEMO_PASSWORD) => {
      const response = await fetch(`${proxied.url}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Forwarded-For": ip },
        body: JSON.stringify({ email, password }),
      })
      await response.body?.cancel()
      return response.status
    }

    it("begona IP'dan xatolar egasini bloklamaydi", async () => {
      for (let i = 0; i < LIMITS.perAccount; i++) assert.equal(await loginFrom("203.0.113.10", "direktor@demo.test", "xato"), 401)
      assert.equal(await loginFrom("203.0.113.10", "direktor@demo.test"), 429)
      assert.equal(await loginFrom("198.51.100.20", "direktor@demo.test"), 200)
    })

    it("ko'p IP'dan bitta email'ga taqsimlangan hujum — email bo'yicha umumiy chegara", async () => {
      for (let i = 0; i < LIMITS.perEmail; i++) {
        assert.equal(await loginFrom(`203.0.113.${20 + i}`, "it@demo.test", "xato"), 401)
      }
      assert.equal(await loginFrom("198.51.100.30", "it@demo.test"), 429)
    })
  })

  it("noto'g'ri formatdagi so'rov hisoblanmaydi", async () => {
    for (let i = 0; i < LIMITS.perIp; i++) await call("POST", "/api/auth/login", { body: { email: "pochta" } })
    assert.equal(await LoginAttempt.countDocuments(), 0)
  })
})

describe("requireAuth / requirePermission", () => {
  let guarded: TestServer

  before(async () => {
    const app = express()
    app.use(sessionMiddleware({ cookieSecure: false }))
    app.get("/api/private", requireAuth, (_req, res) => void res.json({ ok: true }))
    app.get("/api/finance", requirePermission("finance:view"), (req, res) => void res.json({ role: req.auth!.user.role }))
    app.get("/api/users", requirePermission("users:manage", "users:delegate"), (_req, res) => void res.json({ ok: true }))
    app.use(errorHandler)
    guarded = await listen(app)
  })

  afterEach(async () => {
    await StaffAccess.updateOne({ _id: STAFF_ACCESS_ID }, { $set: { delegatedTo: null } })
  })

  after(async () => {
    await guarded?.close()
  })

  it("kirmagan — 401, ruxsat yo'q — 403, ruxsat bor — 200", async () => {
    const base = guarded.url
    assert.equal((await call("GET", "/api/finance", { base })).status, 401)
    assert.equal((await call("GET", "/api/private", { base })).status, 401)

    const sales = (await login("sotuv1@demo.test")).token
    assert.equal((await call("GET", "/api/private", { base, token: sales })).status, 200)
    assert.deepEqual((await call("GET", "/api/finance", { base, token: sales })).body, { code: "forbidden" })

    const director = (await login("direktor@demo.test")).token
    assert.deepEqual((await call("GET", "/api/finance", { base, token: director })).body, { role: "director" })
  })

  it("bir nechta ruxsatdan biri yetarli; topshirilgan huquq ham hisoblanadi", async () => {
    const base = guarded.url
    const director = (await login("direktor@demo.test")).token
    assert.equal((await call("GET", "/api/users", { base, token: director })).status, 200)

    const itToken = (await login("it@demo.test")).token
    assert.equal((await call("GET", "/api/users", { base, token: itToken })).status, 403)
    const it = await User.findOne({ email: "it@demo.test" }).lean()
    await StaffAccess.updateOne({ _id: STAFF_ACCESS_ID }, { $set: { delegatedTo: it!._id } })
    assert.equal((await call("GET", "/api/users", { base, token: itToken })).status, 200)
  })
})

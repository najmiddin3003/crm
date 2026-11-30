/**
 * Xavfsizlik: CSRF himoyasi (`Sec-Fetch-Site` / `Origin`), loglarga shaxsiy ma'lumot tushmasligi.
 * Ruxsatlar matritsasi — access-matrix.test.ts, login cheklovi — auth.test.ts.
 */
import assert from "node:assert/strict"
import { Writable } from "node:stream"
import { after, before, describe, it } from "node:test"
import { fileURLToPath } from "node:url"

import { pino } from "pino"

import { createApp } from "../src/app.ts"
import { connectMongo, disconnectMongo } from "../src/db/mongo.ts"
import { DEMO_PASSWORD, loadDemoData, seedDatabase } from "../src/db/seed.ts"
import { startTestMongo, type TestMongo } from "./helpers/mongo.ts"
import { listen, silentLogger, type TestServer } from "./helpers/server.ts"

const DEMO_DIR = fileURLToPath(new URL("../../crm-sotuv-paneli/demo-data", import.meta.url))
const PANEL_URL = "https://panel.markaz.test"

let mongo: TestMongo
let server: TestServer
let logged: string[] = []

/** Loglarni xotiraga yozadi (nima yozilganini tekshirish uchun). */
const memoryLogger = pino(
  { level: "info" },
  new Writable({
    write(chunk, _encoding, done) {
      logged.push(String(chunk))
      done()
    },
  })
)

async function send(path: string, init: { method?: string; headers?: Record<string, string>; body?: unknown; token?: string }) {
  const headers: Record<string, string> = { ...init.headers }
  if (init.body !== undefined) headers["Content-Type"] = "application/json"
  if (init.token) headers.Cookie = `crm_session=${init.token}`
  const response = await fetch(`${server.url}${path}`, {
    method: init.method ?? "POST",
    headers,
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  })
  const text = await response.text()
  const token = response.headers
    .getSetCookie()
    .map((line) => /^crm_session=([^;]+)/.exec(line)?.[1])
    .find(Boolean)
  return { status: response.status, body: text ? JSON.parse(text) : null, token }
}

async function login(email = "direktor@demo.test", headers: Record<string, string> = {}) {
  const reply = await send("/api/auth/login", { body: { email, password: DEMO_PASSWORD }, headers })
  assert.equal(reply.status, 200)
  return reply.token!
}

const isLoggedIn = async (token: string) => (await send("/api/auth/me", { method: "GET", token })).status === 200

before(async () => {
  mongo = await startTestMongo()
  await connectMongo({ uri: mongo.uri, dbName: "crm_security_test", logger: silentLogger, autoIndex: true })
  await seedDatabase(loadDemoData(DEMO_DIR))
  server = await listen(createApp({ logger: memoryLogger, checkDb: async () => true, panelUrl: PANEL_URL }))
})

after(async () => {
  await server?.close()
  await disconnectMongo()
  await mongo?.stop()
})

describe("CSRF", () => {
  it("boshqa saytdan (cross-site) va qo'shni subdomendan (same-site) o'zgartiruvchi so'rov — 403", async () => {
    const token = await login()
    for (const site of ["cross-site", "same-site"]) {
      const logout = await send("/api/auth/logout", { token, headers: { "Sec-Fetch-Site": site } })
      assert.equal(logout.status, 403, site)
      assert.equal(logout.body.code, "forbidden")
      const block = await send("/api/users/65a000000000000000000003/block", {
        token,
        body: { reason: "Hujum" },
        headers: { "Sec-Fetch-Site": site },
      })
      assert.equal(block.status, 403, site)
    }
    assert.equal(await isLoggedIn(token), true)
    const user = await send("/api/users/65a000000000000000000003", { method: "GET", token })
    assert.equal(user.body.isActive, true)
  })

  it("boshqa saytdan login ham rad etiladi (begona hisobga kiritib qo'yish)", async () => {
    const reply = await send("/api/auth/login", {
      body: { email: "sotuv1@demo.test", password: DEMO_PASSWORD },
      headers: { "Sec-Fetch-Site": "cross-site" },
    })
    assert.equal(reply.status, 403)
    assert.equal(reply.token, undefined)
  })

  it("panelning o'zidan (same-origin), to'g'ridan-to'g'ri (none) va brauzer bo'lmagan mijoz — o'tadi", async () => {
    const token = await login("it@demo.test", { "Sec-Fetch-Site": "same-origin", Origin: PANEL_URL })
    assert.equal((await send("/api/notifications/read-all", { token, headers: { "Sec-Fetch-Site": "same-origin" } })).status, 204)
    assert.equal((await send("/api/notifications/read-all", { token, headers: { "Sec-Fetch-Site": "none" } })).status, 204)
    assert.equal((await send("/api/notifications/read-all", { token })).status, 204)
  })

  it("o'qish (GET) boshqa saytdan ham bloklanmaydi — cookie baribir yuborilmaydi (SameSite)", async () => {
    const token = await login()
    assert.equal((await send("/api/auth/me", { method: "GET", token, headers: { "Sec-Fetch-Site": "cross-site" } })).status, 200)
  })

  it("Sec-Fetch-Site yo'q (eski brauzer): Origin panel manzili bo'lmasa — 403", async () => {
    const token = await login()
    const foreign = await send("/api/auth/logout", { token, headers: { Origin: "https://evil.test" } })
    assert.equal(foreign.status, 403)
    assert.equal(await isLoggedIn(token), true)
    assert.equal((await send("/api/auth/logout", { token, headers: { Origin: PANEL_URL } })).status, 204)
    assert.equal(await isLoggedIn(token), false)
  })
})

describe("loglar", () => {
  it("qidiruv matni (telefon, ism) logga yozilmaydi — faqat yo'l", async () => {
    const token = await login()
    logged = []
    const search = "+998 00 123 45 67"
    const reply = await send(`/api/centers?search=${encodeURIComponent(search)}&page=1`, { method: "GET", token })
    assert.equal(reply.status, 200)
    const text = logged.join("\n")
    assert.match(text, /GET \/api\/centers 200/)
    assert.doesNotMatch(text, /search=|123%20|123 45/)
    assert.doesNotMatch(text, new RegExp(token))
  })
})

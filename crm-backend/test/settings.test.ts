/**
 * Sozlamalar API (Telegram) — haqiqiy MongoDB, soxta Telegram mijozi (tashqariga so'rov ketmaydi).
 * Demo: bot "ulangan" deb yozilgan, lekin token yo'q — shuning uchun API rejimida ulanmagan
 * ko'rinadi; 2 ta chat (IT va Sotuv bo'limlari).
 */
import assert from "node:assert/strict"
import { randomBytes } from "node:crypto"
import { after, before, describe, it } from "node:test"
import { fileURLToPath } from "node:url"

import { createApp } from "../src/app.ts"
import { connectMongo, disconnectMongo } from "../src/db/mongo.ts"
import { loadDemoData, seedDatabase } from "../src/db/seed.ts"
import { decryptSecret } from "../src/lib/secret-box.ts"
import { TelegramUnavailableError, type TelegramClient } from "../src/modules/settings/telegram-client.ts"
import { TELEGRAM_SETTINGS_ID, TelegramSettings } from "../src/modules/settings/telegram-settings.model.ts"
import { apiClient } from "./helpers/api.ts"
import { startTestMongo, type TestMongo } from "./helpers/mongo.ts"
import { listen, silentLogger, type TestServer } from "./helpers/server.ts"

const DEMO_DIR = fileURLToPath(new URL("../../crm-sotuv-paneli/demo-data", import.meta.url))

const KEY = randomBytes(32)
const TOKEN = "1234567890:AAEexampleexampleexampleexample_123"
const REJECTED_TOKEN = "1234567890:AAErejectedrejectedrejectedrejected"
const DOWN_TOKEN = "1234567890:AAEdowndowndowndowndowndowndowndown"
/** Shu chatga xabar yetib bormaydi (bot chiqarib yuborilgan). */
const BROKEN_CHAT = "-1000000000002"
const MISSING_ID = "6a0000000000000000000000"

type Json = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any

/** Soxta Telegram: chaqiruvlarni yozib boradi. */
const calls: { method: string; token: string; chatId?: string }[] = []
const fakeTelegram: TelegramClient = {
  async getBotUsername(token) {
    calls.push({ method: "getMe", token })
    if (token === DOWN_TOKEN) throw new TelegramUnavailableError()
    return token === TOKEN ? "demo_crm_panel_bot" : null
  },
  async sendMessage(token, chatId) {
    calls.push({ method: "sendMessage", token, chatId })
    return chatId !== BROKEN_CHAT
  },
}

let mongo: TestMongo
let server: TestServer
let noKeyServer: TestServer
let api: ReturnType<typeof apiClient>
let noKeyApi: ReturnType<typeof apiClient>
const tokens = { director: "", it: "", sales1: "", itNoKey: "" }

const get = (path: string, token = tokens.it) => api.call<Json>("GET", path, { token })
const send = (method: string, path: string, body?: unknown, token = tokens.it) =>
  api.call<Json>(method, path, { token, body })

const chat = (overrides: Json = {}) => ({
  title: " Rahbariyat ",
  chatId: "-1000000000003",
  isActive: true,
  kinds: ["service_expired", "crm_down", "crm_down"],
  ...overrides,
})

const storedCipher = async () =>
  (await TelegramSettings.findById(TELEGRAM_SETTINGS_ID).select("+tokenCipher").lean())?.tokenCipher

before(async () => {
  mongo = await startTestMongo()
  await connectMongo({ uri: mongo.uri, dbName: "crm_settings_test", logger: silentLogger, autoIndex: true })
  await seedDatabase(loadDemoData(DEMO_DIR))
  const options = { logger: silentLogger, checkDb: async () => true, telegram: fakeTelegram }
  server = await listen(createApp({ ...options, encryptionKey: KEY }))
  noKeyServer = await listen(createApp(options))
  api = apiClient(server.url)
  noKeyApi = apiClient(noKeyServer.url)
  tokens.director = await api.loginAs("direktor@demo.test")
  tokens.it = await api.loginAs("it@demo.test")
  tokens.sales1 = await api.loginAs("sotuv1@demo.test")
  tokens.itNoKey = await noKeyApi.loginAs("it@demo.test")
})

after(async () => {
  await server?.close()
  await noKeyServer?.close()
  await disconnectMongo()
  await mongo?.stop()
})

describe("ruxsatlar", () => {
  it("kirmagan — 401, direktor va sotuv — 403, IT — 200", async () => {
    assert.equal((await api.call("GET", "/api/settings/telegram")).status, 401)
    assert.equal((await get("/api/settings/telegram", tokens.director)).status, 403)
    assert.equal((await get("/api/settings/telegram", tokens.sales1)).status, 403)
    assert.equal((await send("POST", "/api/settings/telegram/connect", { token: TOKEN }, tokens.director)).status, 403)
    assert.equal((await get("/api/settings/system", tokens.sales1)).status, 403)
    assert.equal((await get("/api/settings/telegram")).status, 200)
  })

  it("demo holat: token yo'q — ulanmagan, chatlar ko'rinadi", async () => {
    const { body } = await get("/api/settings/telegram")
    assert.equal(body.connected, false)
    assert.equal(body.botUsername, null)
    assert.equal(body.connectedAt, null)
    assert.deepEqual(
      body.chats.map((item: Json) => item.chatId),
      ["-1000000000001", BROKEN_CHAT]
    )
  })

  it("tizim ma'lumoti — API rejimi", async () => {
    const { status, body } = await get("/api/settings/system")
    assert.equal(status, 200)
    assert.deepEqual(body, { dataSource: "api", mockDbVersion: null, seededAt: null })
  })
})

describe("botni ulash", () => {
  it("format noto'g'ri — 400, Telegram'ga so'rov ketmaydi", async () => {
    calls.length = 0
    for (const token of ["", "abc", "123:short", `${TOKEN} extra`]) {
      const reply = await send("POST", "/api/settings/telegram/connect", { token })
      assert.equal(reply.status, 400, token)
      assert.ok(reply.body.fieldErrors.token)
    }
    assert.equal(calls.length, 0)
  })

  it("Telegram tokenni rad etsa — 400 token: invalid, hech narsa saqlanmaydi", async () => {
    const reply = await send("POST", "/api/settings/telegram/connect", { token: REJECTED_TOKEN })
    assert.equal(reply.status, 400)
    assert.deepEqual(reply.body.fieldErrors, { token: "invalid" })
    assert.equal(await storedCipher(), undefined)
  })

  it("Telegram javob bermasa — 503 unavailable, javobda token yo'q, hech narsa saqlanmaydi", async () => {
    const reply = await send("POST", "/api/settings/telegram/connect", { token: DOWN_TOKEN })
    assert.equal(reply.status, 503)
    assert.deepEqual(reply.body, { code: "unavailable" })
    assert.ok(!JSON.stringify(reply.body).includes("AAE"))
    assert.equal(await storedCipher(), undefined)
  })

  it("serverda kalit yo'q — 409, Telegram'ga so'rov ketmaydi", async () => {
    calls.length = 0
    const reply = await noKeyApi.call<Json>("POST", "/api/settings/telegram/connect", {
      token: tokens.itNoKey,
      body: { token: TOKEN },
    })
    assert.equal(reply.status, 409)
    assert.match(reply.body.message, /SETTINGS_ENCRYPTION_KEY/)
    assert.deepEqual(reply.body.fieldErrors, { telegram: "not_configured" })
    assert.equal(calls.length, 0)
  })

  it("to'g'ri token — ulanadi; token javobda yo'q, bazada shifrlangan", async () => {
    const reply = await send("POST", "/api/settings/telegram/connect", { token: `  ${TOKEN} ` })
    assert.equal(reply.status, 200)
    assert.equal(reply.body.connected, true)
    assert.equal(reply.body.botUsername, "demo_crm_panel_bot")
    assert.ok(reply.body.connectedAt)
    assert.ok(!JSON.stringify(reply.body).includes(TOKEN))
    assert.ok(!("tokenCipher" in reply.body))

    const cipher = await storedCipher()
    assert.ok(cipher && !cipher.includes(TOKEN))
    assert.equal(decryptSecret(cipher, KEY), TOKEN)
    assert.equal(decryptSecret(cipher, randomBytes(32)), null)

    // Qayta o'qilganda ham token chiqmaydi.
    const again = await get("/api/settings/telegram")
    assert.equal(again.body.connected, true)
    assert.ok(!JSON.stringify(again.body).includes(TOKEN))
  })
})

describe("chatlar", () => {
  let chatRowId = ""

  it("qo'shish — 201, nom tozalanadi, takroriy turlar olib tashlanadi", async () => {
    const reply = await send("POST", "/api/settings/telegram/chats", chat())
    assert.equal(reply.status, 201)
    const added = reply.body.chats.find((item: Json) => item.chatId === "-1000000000003")
    assert.equal(added.title, "Rahbariyat")
    assert.deepEqual(added.kinds, ["service_expired", "crm_down"])
    assert.ok(added.createdAt && added.updatedAt)
    chatRowId = added._id
  })

  it("takroriy chat ID — 409", async () => {
    const reply = await send("POST", "/api/settings/telegram/chats", chat({ title: "Boshqa" }))
    assert.equal(reply.status, 409)
    assert.deepEqual(reply.body.fieldErrors, { chatId: "duplicate" })
  })

  it("noto'g'ri maydonlar — 400 va aniq kodlar", async () => {
    const cases: [Json, Json][] = [
      [{ title: " a " }, { title: "required" }],
      [{ chatId: "abc" }, { chatId: "invalid" }],
      [{ chatId: "-12" }, { chatId: "invalid" }],
      [{ kinds: [] }, { kinds: "required" }],
      [{ kinds: ["unknown_kind"] }, { kinds: "required" }],
      [{ kinds: "crm_down" }, { kinds: "required" }],
    ]
    for (const [overrides, fieldErrors] of cases) {
      const reply = await send("POST", "/api/settings/telegram/chats", chat({ chatId: "-1000000000009", ...overrides }))
      assert.equal(reply.status, 400, JSON.stringify(overrides))
      assert.deepEqual(reply.body.fieldErrors, fieldErrors)
    }
  })

  it("tahrirlash — qisman; boshqa chatning ID'si — 409; yo'q chat — 404", async () => {
    const updated = await send("PATCH", `/api/settings/telegram/chats/${chatRowId}`, { isActive: false })
    assert.equal(updated.status, 200)
    const row = updated.body.chats.find((item: Json) => item._id === chatRowId)
    assert.equal(row.isActive, false)
    assert.equal(row.title, "Rahbariyat")

    // O'z ID'sini qayta yuborish — takror hisoblanmaydi.
    assert.equal((await send("PATCH", `/api/settings/telegram/chats/${chatRowId}`, { chatId: "-1000000000003" })).status, 200)

    const duplicate = await send("PATCH", `/api/settings/telegram/chats/${chatRowId}`, { chatId: "-1000000000001" })
    assert.equal(duplicate.status, 409)
    assert.deepEqual(duplicate.body.fieldErrors, { chatId: "duplicate" })

    assert.equal((await send("PATCH", `/api/settings/telegram/chats/${MISSING_ID}`, { isActive: true })).status, 404)
    assert.equal((await send("PATCH", "/api/settings/telegram/chats/abc", { isActive: true })).status, 404)
    assert.equal((await send("PATCH", `/api/settings/telegram/chats/${chatRowId}`, { kinds: [] })).status, 400)
  })

  it("o'chirish — ro'yxatdan chiqadi, qayta — 404", async () => {
    const removed = await send("DELETE", `/api/settings/telegram/chats/${chatRowId}`)
    assert.equal(removed.status, 200)
    assert.ok(!removed.body.chats.some((item: Json) => item._id === chatRowId))
    assert.equal((await send("DELETE", `/api/settings/telegram/chats/${chatRowId}`)).status, 404)
  })
})

describe("sinov xabari", () => {
  it("har bir aktiv chatga — ochilgan token bilan; yetib borganlar soni qaytadi", async () => {
    calls.length = 0
    const reply = await send("POST", "/api/settings/telegram/test")
    assert.equal(reply.status, 200)
    assert.deepEqual(reply.body, { sentTo: 1 })
    assert.deepEqual(
      calls.map((call) => [call.method, call.token, call.chatId]).sort(),
      [
        ["sendMessage", TOKEN, "-1000000000001"],
        ["sendMessage", TOKEN, BROKEN_CHAT],
      ]
    )
    assert.ok((await get("/api/settings/telegram")).body.lastTestAt)
  })

  it("aktiv chat yo'q — 409 chats: empty", async () => {
    const { body } = await get("/api/settings/telegram")
    for (const item of body.chats) {
      await send("PATCH", `/api/settings/telegram/chats/${item._id}`, { isActive: false })
    }
    const reply = await send("POST", "/api/settings/telegram/test")
    assert.equal(reply.status, 409)
    assert.deepEqual(reply.body.fieldErrors, { chats: "empty" })
  })

  it("kalitsiz server tokenni ocha olmaydi — 409 telegram: not_connected", async () => {
    const reply = await noKeyApi.call<Json>("POST", "/api/settings/telegram/test", { token: tokens.itNoKey })
    assert.equal(reply.status, 409)
    assert.deepEqual(reply.body.fieldErrors, { telegram: "not_connected" })
  })

  it("uzish — token bazadan o'chadi, sinov — 409 not_connected", async () => {
    const reply = await send("DELETE", "/api/settings/telegram")
    assert.equal(reply.status, 200)
    assert.equal(reply.body.connected, false)
    assert.equal(reply.body.botUsername, null)
    assert.equal(await storedCipher(), undefined)

    const test = await send("POST", "/api/settings/telegram/test")
    assert.equal(test.status, 409)
    assert.deepEqual(test.body.fieldErrors, { telegram: "not_connected" })
  })
})

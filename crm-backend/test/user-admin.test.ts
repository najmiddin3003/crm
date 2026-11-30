/**
 * Serverdan xodimlarni boshqarish (`npm run user`): birinchi direktor, parol berish.
 * Haqiqiy MongoDB, oxirida CLI'ning o'zi ham ishga tushiriladi (parol stdin orqali).
 */
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { after, before, describe, it } from "node:test"
import { fileURLToPath } from "node:url"

import { createApp } from "../src/app.ts"
import { connectMongo, disconnectMongo } from "../src/db/mongo.ts"
import { loadDemoData, seedDatabase } from "../src/db/seed.ts"
import { Session } from "../src/modules/auth/session.model.ts"
import { checkPassword, createDirector, setPassword } from "../src/modules/users/user-admin.ts"
import { User } from "../src/modules/users/user.model.ts"
import { apiClient } from "./helpers/api.ts"
import { startTestMongo, type TestMongo } from "./helpers/mongo.ts"
import { listen, silentLogger, type TestServer } from "./helpers/server.ts"

const DEMO_DIR = fileURLToPath(new URL("../../crm-sotuv-paneli/demo-data", import.meta.url))
const BACKEND_DIR = fileURLToPath(new URL("..", import.meta.url))
const DB_NAME = "crm_user_admin_test"
const PASSWORD = "Yangi-parol-2026"

let mongo: TestMongo
let server: TestServer
let api: ReturnType<typeof apiClient>

const login = (email: string, password: string) => api.call("POST", "/api/auth/login", { body: { email, password } })

before(async () => {
  mongo = await startTestMongo()
  await connectMongo({ uri: mongo.uri, dbName: DB_NAME, logger: silentLogger, autoIndex: true })
  await seedDatabase(loadDemoData(DEMO_DIR))
  server = await listen(createApp({ logger: silentLogger, checkDb: async () => true }))
  api = apiClient(server.url)
})

after(async () => {
  await server?.close()
  await disconnectMongo()
  await mongo?.stop()
})

describe("parol talablari", () => {
  it("qisqa, bo'shliqli, bir xil belgili parol rad etiladi", () => {
    assert.match(checkPassword("qisqa1")!, /kamida 10/)
    assert.match(checkPassword(" bo'shliq-bilan-parol")!, /bo'shliq/)
    assert.match(checkPassword("aaaaaaaaaaaa")!, /oddiy/)
    assert.match(checkPassword("x".repeat(257))!, /256/)
    assert.equal(checkPassword(PASSWORD), null)
  })
})

describe("createDirector", () => {
  it("yangi direktor — darhol kira oladi, parol xesh ko'rinishida", async () => {
    const created = await createDirector({ fullName: "Bosh Direktor", email: " Boss@Markaz.test ", phone: "+998 00 111 22 33" }, PASSWORD)
    assert.equal(created.email, "boss@markaz.test")
    const stored = await User.findById(created.id).select("+passwordHash").lean()
    assert.equal(stored!.role, "director")
    assert.match(stored!.passwordHash!, /^scrypt\$/)
    assert.ok(!stored!.passwordHash!.includes(PASSWORD))

    const reply = await login("boss@markaz.test", PASSWORD)
    assert.equal(reply.status, 200)
    assert.equal((reply.body as { role: string }).role, "director")
  })

  it("band email, noto'g'ri ma'lumot yoki zaif parol — yaratilmaydi", async () => {
    const before = await User.countDocuments()
    await assert.rejects(createDirector({ fullName: "Ikkinchi", email: "boss@markaz.test", phone: "+998 00 111 22 34" }, PASSWORD), {
      code: "conflict",
    })
    await assert.rejects(createDirector({ fullName: "Ab", email: "yoq", phone: "123" }, PASSWORD), (error: { code: string; fieldErrors: object }) => {
      assert.equal(error.code, "validation")
      assert.deepEqual(Object.keys(error.fieldErrors).sort(), ["email", "fullName", "phone"])
      return true
    })
    await assert.rejects(createDirector({ fullName: "Uchinchi", email: "u@markaz.test", phone: "+998 00 111 22 35" }, "qisqa"), {
      code: "validation",
    })
    assert.equal(await User.countDocuments(), before)
  })
})

describe("setPassword", () => {
  it("parol almashadi, eski parol ishlamaydi, ochiq sessiyalar yopiladi", async () => {
    const token = await api.loginAs("sotuv2@demo.test")
    assert.equal((await api.call("GET", "/api/auth/me", { token })).status, 200)

    const result = await setPassword("SOTUV2@demo.test", PASSWORD)
    assert.equal(result.closedSessions, 1)
    assert.equal((await api.call("GET", "/api/auth/me", { token })).status, 401)
    assert.equal((await login("sotuv2@demo.test", "demo1234")).status, 401)
    assert.equal((await login("sotuv2@demo.test", PASSWORD)).status, 200)
  })

  it("noma'lum email va zaif parol", async () => {
    await assert.rejects(setPassword("yoq@demo.test", PASSWORD), { code: "not_found" })
    await assert.rejects(setPassword("sotuv3@demo.test", "123"), { code: "validation" })
  })
})

describe("npm run user (CLI)", () => {
  const run = (args: string[], stdin: string) =>
    spawnSync(process.execPath, ["scripts/user.ts", ...args], {
      cwd: BACKEND_DIR,
      input: stdin,
      encoding: "utf8",
      env: { ...process.env, MONGODB_URI: mongo.uri, MONGODB_DB: DB_NAME, NODE_ENV: "production" },
      timeout: 60_000,
    })

  it("set-password: parol stdin'dan, ekranga chiqmaydi", async () => {
    const result = run(["set-password", "sotuv3@demo.test"], `${PASSWORD}\n`)
    assert.equal(result.status, 0, result.stderr)
    assert.match(result.stdout, /parol o'rnatildi/)
    assert.ok(!result.stdout.includes(PASSWORD) && !result.stderr.includes(PASSWORD))
    assert.equal((await login("sotuv3@demo.test", PASSWORD)).status, 200)
  })

  it("create-director va xatolar: aniq xabar, chiqish kodi 1", async () => {
    const created = run(["create-director", "--email", "ikki@markaz.test", "--name", "Ikkinchi Direktor", "--phone", "+998 00 222 33 44"], `${PASSWORD}\n`)
    assert.equal(created.status, 0, created.stderr)
    assert.equal((await login("ikki@markaz.test", PASSWORD)).status, 200)

    const weak = run(["set-password", "sotuv1@demo.test"], "123\n")
    assert.equal(weak.status, 1)
    assert.match(weak.stderr, /Parol: kamida 10/)

    const usage = run(["nimadir"], "")
    assert.equal(usage.status, 1)
    assert.match(usage.stderr, /Foydalanish/)
  })
})

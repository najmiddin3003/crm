import assert from "node:assert/strict"
import { after, before, describe, it } from "node:test"
import { fileURLToPath } from "node:url"

import { Types } from "mongoose"

import { COLLECTION_MODELS, COLLECTION_NAMES } from "../src/db/models.ts"
import { connectMongo, disconnectMongo } from "../src/db/mongo.ts"
import {
  findAnchor,
  findBrokenReferences,
  findDuplicateIds,
  loadDemoData,
  seedDatabase,
  SeedError,
  SeedNotEmptyError,
  shiftDates,
  type DemoData,
} from "../src/db/seed.ts"
import { Center } from "../src/modules/centers/center.model.ts"
import { Domain } from "../src/modules/infrastructure/domain.model.ts"
import { Server } from "../src/modules/infrastructure/server.model.ts"
import { TelegramSettings } from "../src/modules/settings/telegram-settings.model.ts"
import { User } from "../src/modules/users/user.model.ts"
import { startTestMongo, type TestMongo } from "./helpers/mongo.ts"
import { silentLogger } from "./helpers/server.ts"

const DEMO_DIR = fileURLToPath(new URL("../../crm-sotuv-paneli/demo-data", import.meta.url))
const DAY_MS = 86_400_000

const data = loadDemoData(DEMO_DIR)
const clone = (): DemoData => structuredClone(data)

async function countAll(): Promise<Record<string, number>> {
  const counts: Record<string, number> = {}
  for (const name of COLLECTION_NAMES) counts[name] = await COLLECTION_MODELS[name].countDocuments()
  counts.settings = await TelegramSettings.collection.countDocuments()
  return counts
}

const expectedCounts = {
  ...Object.fromEntries(COLLECTION_NAMES.map((name) => [name, data.collections[name].length])),
  settings: data.settings.length,
}

describe("seed: yordamchi funksiyalar", () => {
  it("findAnchor — eng so'nggi updatedAt", () => {
    assert.equal(findAnchor(data)?.toISOString(), "2026-11-29T15:54:32.805Z")
    assert.equal(findAnchor({ collections: { users: [] } as unknown as DemoData["collections"], settings: [] }), null)
  })

  it("shiftDates — faqat ISO sanalar, ichma-ich ham", () => {
    const input = {
      at: "2026-01-01T00:00:00.000Z",
      nested: { list: ["2026-01-02T00:00:00.000Z", "2026-01", "+998 00 100 00 01"] },
      amount: 5,
      empty: null,
    }
    assert.deepEqual(shiftDates(input, DAY_MS), {
      at: "2026-01-02T00:00:00.000Z",
      nested: { list: ["2026-01-03T00:00:00.000Z", "2026-01", "+998 00 100 00 01"] },
      amount: 5,
      empty: null,
    })
    assert.equal(input.at, "2026-01-01T00:00:00.000Z", "asl obyekt o'zgarmaydi")
  })

  it("demo nusxada bog'lanishlar butun, _id takrorlanmaydi", () => {
    assert.deepEqual(findBrokenReferences(data), [])
    assert.deepEqual(findDuplicateIds(data), [])
  })

  it("buzilgan bog'lanish va takroriy _id topiladi", () => {
    const broken = clone()
    broken.collections.centers[0]!.managerId = "65a0000000000000000000ff"
    broken.collections.users.push(structuredClone(broken.collections.users[0]!))
    assert.equal(findBrokenReferences(broken).length, 1)
    assert.match(findBrokenReferences(broken)[0]!, /managerId = 65a0000000000000000000ff — users da topilmadi/)
    assert.match(findDuplicateIds(broken)[0]!, /^users: _id 65a000000000000000000001 takrorlangan$/)
  })
})

describe("seed: haqiqiy MongoDB", () => {
  let mongo: TestMongo
  const anchor = findAnchor(data)!
  const now = new Date(anchor.getTime() + 10 * DAY_MS)

  before(async () => {
    mongo = await startTestMongo()
    await connectMongo({ uri: mongo.uri, dbName: "crm_seed_test", logger: silentLogger, autoIndex: false })
  })

  after(async () => {
    await disconnectMongo()
    await mongo?.stop()
  })

  it("bo'sh bazaga yuklaydi: soni, turlari, sanalar 10 kunga surilgan", async () => {
    const result = await seedDatabase(data, { now })
    assert.deepEqual(result.counts, expectedCounts)
    assert.equal(result.shiftedDays, 10)
    assert.deepEqual(await countAll(), expectedCounts)

    const raw = data.collections.centers[0]!
    const stored = await Center.collection.findOne({ _id: new Types.ObjectId(String(raw._id)) })
    assert.ok(stored)
    assert.ok(stored._id instanceof Types.ObjectId)
    assert.ok(stored.managerId instanceof Types.ObjectId)
    assert.ok(stored.service.endDate instanceof Date)
    const rawEnd = Date.parse((raw.service as { endDate: string }).endDate)
    assert.equal(stored.service.endDate.getTime(), rawEnd + 10 * DAY_MS)
    assert.equal("__v" in stored, false)

    const director = await User.findOne({ email: "direktor@demo.test" }).lean()
    assert.equal(director?.role, "director")
    const telegram = await TelegramSettings.findById("telegram").lean()
    assert.equal(telegram?.chats.length, 2)
  })

  it("baza bo'sh bo'lmasa — rad etadi, ma'lumot o'zgarmaydi", async () => {
    await assert.rejects(seedDatabase(data, { now }), SeedNotEmptyError)
    assert.deepEqual(await countAll(), expectedCounts)
  })

  it("--reset — o'chirib, qaytadan yuklaydi (sanalarni surmasdan ham)", async () => {
    await User.collection.updateOne({ email: "direktor@demo.test" }, { $set: { fullName: "O'zgartirilgan" } })
    const result = await seedDatabase(data, { reset: true, shift: false })
    assert.equal(result.shiftedDays, 0)
    assert.deepEqual(await countAll(), expectedCounts)
    const director = await User.findOne({ email: "direktor@demo.test" }).lean()
    assert.equal(director?.fullName, "Sardor Aliyev")
    const stored = await Center.findById(String(data.collections.centers[0]!._id)).lean()
    assert.equal(stored?.service.endDate.toISOString(), (data.collections.centers[0]!.service as { endDate: string }).endDate)
  })

  it("noto'g'ri yozuv — bazaga tegmasdan rad etadi", async () => {
    const broken = clone()
    broken.collections.centers[3]!.status = "yopilgan"
    await assert.rejects(seedDatabase(broken, { reset: true }), (error: Error) => {
      return error instanceof SeedError && /centers .*status/.test(error.message)
    })
    assert.deepEqual(await countAll(), expectedCounts)
  })

  it("sxemada yo'q maydon — rad etadi", async () => {
    const broken = clone()
    broken.collections.servers[0]!.password = "maxfiy"
    await assert.rejects(seedDatabase(broken, { reset: true }), /servers .*sxemada yo'q maydonlar — password/)
  })

  it("yozishda xato (takroriy email) — tranzaksiya qaytariladi, eski ma'lumot joyida", async () => {
    const broken = clone()
    broken.collections.users[1]!.email = broken.collections.users[0]!.email
    await assert.rejects(seedDatabase(broken, { reset: true }), (error: Error & { code?: number }) => error.code === 11000)
    assert.deepEqual(await countAll(), expectedCounts)
    assert.equal(await User.countDocuments({ email: "it@demo.test" }), 1)
  })

  it("unique indekslar ishlaydi: email (katta-kichik harfdan qat'i nazar), server nomi, domen", async () => {
    const isDuplicate = (error: Error & { code?: number }) => error.code === 11000
    const user = data.collections.users[0]!
    await assert.rejects(User.create({ ...user, _id: new Types.ObjectId(), email: "DIREKTOR@demo.test" }), isDuplicate)
    const server = data.collections.servers[0]!
    await assert.rejects(Server.create({ ...server, _id: new Types.ObjectId(), ipAddress: "192.0.2.250" }), isDuplicate)
    const domain = data.collections.domains[0]!
    await assert.rejects(Domain.create({ ...domain, _id: new Types.ObjectId(), centerId: null }), isDuplicate)
  })
})

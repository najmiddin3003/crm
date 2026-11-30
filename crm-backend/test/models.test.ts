/**
 * Modellar panelning demo bazasiga aynan mos: har bir yozuv sxemadan o'tadi va
 * JSON ko'rinishi (API javobi) asl nusxa bilan bir xil chiqadi — maydon yo'qolmaydi, qo'shilmaydi.
 */
import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { fileURLToPath } from "node:url"

import { COLLECTION_MODELS, COLLECTION_NAMES, SETTINGS_MODELS, type AnyModel } from "../src/db/models.ts"
import { loadDemoData, type RawDoc } from "../src/db/seed.ts"
import { Transaction } from "../src/modules/finance/transaction.model.ts"
import { Server } from "../src/modules/infrastructure/server.model.ts"
import { Lead } from "../src/modules/sales/lead.model.ts"
import { TelegramSettings } from "../src/modules/settings/telegram-settings.model.ts"
import { User } from "../src/modules/users/user.model.ts"

const DEMO_DIR = fileURLToPath(new URL("../../crm-sotuv-paneli/demo-data", import.meta.url))
const data = loadDemoData(DEMO_DIR)

async function roundTrip(model: AnyModel, raw: RawDoc) {
  const doc = new model(raw)
  await doc.validate()
  assert.deepEqual(JSON.parse(JSON.stringify(doc)), raw, `${model.modelName} ${String(raw._id)}`)
}

async function invalidPaths(model: AnyModel, raw: RawDoc): Promise<string[]> {
  try {
    await new model(raw).validate()
    return []
  } catch (error) {
    return Object.keys((error as { errors?: Record<string, unknown> }).errors ?? {}).sort()
  }
}

describe("modellar ↔ demo-data", () => {
  for (const name of COLLECTION_NAMES) {
    it(`${name}: ${data.collections[name].length} ta yozuv sxemaga mos`, async () => {
      assert.ok(data.collections[name].length > 0)
      for (const raw of data.collections[name]) await roundTrip(COLLECTION_MODELS[name], raw)
    })
  }

  it("settings: staff_access va telegram", async () => {
    assert.deepEqual(data.settings.map((doc) => doc._id).sort(), Object.keys(SETTINGS_MODELS).sort())
    for (const raw of data.settings) {
      await roundTrip((SETTINGS_MODELS as Record<string, AnyModel>)[String(raw._id)]!, raw)
    }
  })
})

describe("sxema qoidalari", () => {
  const first = <T extends RawDoc>(name: keyof typeof COLLECTION_MODELS) => structuredClone(data.collections[name][0]) as T

  it("noma'lum rol, noto'g'ri email", async () => {
    assert.deepEqual(await invalidPaths(User, { ...first("users"), role: "admin", email: "pochta" }), ["email", "role"])
  })

  it("email kichik harfga o'tadi", () => {
    assert.equal(new User({ ...first("users"), email: " Direktor@Demo.TEST " }).email, "direktor@demo.test")
  })

  it("server: IP manzil va foizlar tekshiriladi", async () => {
    const server = first("servers")
    assert.deepEqual(await invalidPaths(Server, { ...server, ipAddress: "999.1.1.1" }), ["ipAddress"])
    assert.deepEqual(await invalidPaths(Server, { ...server, usage: { cpu: 101, ram: 50, disk: -1 } }), [
      "usage.cpu",
      "usage.disk",
    ])
  })

  it("moliya: toifa turiga mos, summa butun va musbat", async () => {
    const income = data.collections.transactions.find((doc) => doc.type === "income")!
    assert.deepEqual(await invalidPaths(Transaction, { ...income, category: "servers" }), ["category"])
    assert.deepEqual(await invalidPaths(Transaction, { ...income, amount: 1.5 }), ["amount"])
    assert.deepEqual(await invalidPaths(Transaction, { ...income, amount: 0 }), ["amount"])
  })

  it("lid: keyingi qadam null bo'lishi mumkin, bo'lsa — matn va sana majburiy", async () => {
    const lead = first("leads")
    assert.deepEqual(await invalidPaths(Lead, { ...lead, nextAction: null }), [])
    assert.deepEqual(await invalidPaths(Lead, { ...lead, nextAction: { text: "" } }), [
      "nextAction.dueAt",
      "nextAction.text",
    ])
  })

  it("telegram: noma'lum bildirishnoma turi va noto'g'ri chat ID", async () => {
    const telegram = structuredClone(data.settings.find((doc) => doc._id === "telegram")!)
    const chats = telegram.chats as RawDoc[]
    chats[0] = { ...chats[0], kinds: ["yoq_tur"], chatId: "@kanal" }
    assert.deepEqual(await invalidPaths(TelegramSettings, telegram), ["chats.0.chatId", "chats.0.kinds.0"])
  })
})

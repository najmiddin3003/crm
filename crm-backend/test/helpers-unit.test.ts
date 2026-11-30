import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { pageWindow } from "../src/http/list-query.ts"
import {
  calendarDaysUntil,
  startOfTashkentDay,
  tashkentDateKey,
  tashkentMonthKey,
  tashkentMonthRange,
  tashkentMonthStart,
  tashkentYearMonth,
} from "../src/lib/datetime.ts"
import { normalizeUzPhone, searchRegex, uzCollator } from "../src/lib/text.ts"
import { decryptSecret, encryptSecret } from "../src/lib/secret-box.ts"
import { getServiceState, serviceStateCondition } from "../src/modules/centers/service-state.ts"
import { createTelegramClient, TelegramUnavailableError } from "../src/modules/settings/telegram-client.ts"

const DAY = 86_400_000

describe("searchRegex", () => {
  it("apostrof turlari va harf katta-kichikligi farqsiz", () => {
    const regex = searchRegex(" o'quv ")
    for (const value of ["O‘quv markazi", "o’quv", "Oʻquv", "o`quv"]) assert.ok(regex.test(value), value)
    assert.equal(regex.test("oquv"), false)
  })

  it("maxsus belgilar oddiy matn sifatida", () => {
    assert.equal(searchRegex(".*").test("har qanday"), false)
    assert.ok(searchRegex("(a+b)").test("x (a+b) y"))
  })
})

describe("normalizeUzPhone", () => {
  it("turli yozilishlar bir xil ko'rinishga keladi", () => {
    for (const value of ["+998 00 123 45 67", "998001234567", "00 123-45-67", "(00) 1234567"]) {
      assert.equal(normalizeUzPhone(value), "+998 00 123 45 67", value)
    }
  })

  it("noto'g'ri raqam — null", () => {
    for (const value of ["12345", "+7 900 123 45 67", "99800123456789", ""]) assert.equal(normalizeUzPhone(value), null, value)
  })
})

describe("uzCollator", () => {
  it("O‘, G‘, Sh, Ch — Z dan keyin", () => {
    const sorted = ["Sharq", "O‘zbegim", "Zarafshon", "Gulshan", "Chinor", "G‘alaba", "Bilim"].sort(uzCollator.compare)
    assert.deepEqual(sorted.slice(0, 3), ["Bilim", "Gulshan", "Zarafshon"])
    assert.deepEqual(sorted.slice(3).sort(uzCollator.compare), sorted.slice(3))
    assert.ok(sorted.indexOf("Zarafshon") < sorted.indexOf("O‘zbegim"))
  })
})

describe("pageWindow", () => {
  it("sahifa chegaradan chiqsa — oxirgi sahifa; bo'sh ro'yxat — 1-sahifa", () => {
    assert.deepEqual(pageWindow(25, 1, 10), { page: 1, totalPages: 3, skip: 0 })
    assert.deepEqual(pageWindow(25, 9, 10), { page: 3, totalPages: 3, skip: 20 })
    assert.deepEqual(pageWindow(0, 5, 10), { page: 1, totalPages: 1, skip: 0 })
  })
})

describe("xizmat muddati holati", () => {
  const now = new Date("2026-11-30T12:00:00.000Z")

  it("chegaralar: o'tgan — expired, 30 kungacha — expiring, keyin — active", () => {
    assert.equal(getServiceState(new Date(now.getTime() - 1), now), "expired")
    assert.equal(getServiceState(now, now), "expiring")
    assert.equal(getServiceState(new Date(now.getTime() + 30 * DAY), now), "expiring")
    assert.equal(getServiceState(new Date(now.getTime() + 30 * DAY + 1), now), "active")
  })

  it("baza sharti getServiceState bilan mos", () => {
    const limit = new Date(now.getTime() + 30 * DAY)
    assert.deepEqual(serviceStateCondition("expired", now), { $lt: now })
    assert.deepEqual(serviceStateCondition("expiring", now), { $gte: now, $lte: limit })
    assert.deepEqual(serviceStateCondition("active", now), { $gt: limit })
  })
})

describe("Toshkent vaqti", () => {
  it("kun boshlanishi — Toshkent yarim tuni (UTC 19:00)", () => {
    assert.equal(startOfTashkentDay(new Date("2026-11-30T18:59:59.999Z")).toISOString(), "2026-11-29T19:00:00.000Z")
    assert.equal(startOfTashkentDay(new Date("2026-11-30T19:00:00.000Z")).toISOString(), "2026-11-30T19:00:00.000Z")
  })

  it("oy chegarasi: UTC bo'yicha 30-noyabr 20:00 — Toshkentda allaqachon dekabr", () => {
    const now = new Date("2026-11-30T20:00:00.000Z")
    assert.deepEqual(tashkentYearMonth(now), { year: 2026, month: 11 })
    assert.equal(tashkentMonthKey(now), "2026-12")
    const range = tashkentMonthRange(now)
    assert.equal(range.start.toISOString(), "2026-11-30T19:00:00.000Z")
    assert.equal(range.end.toISOString(), "2026-12-31T19:00:00.000Z")
  })

  it("oy raqami 0–11 dan chiqsa — yil almashadi", () => {
    assert.equal(tashkentMonthKey(tashkentMonthStart(2026, -1)), "2025-12")
    assert.equal(tashkentMonthKey(tashkentMonthStart(2026, 12)), "2027-01")
    assert.equal(tashkentMonthKey(tashkentMonthStart(2026, -13)), "2024-12")
  })

  it("sana kaliti va kalendar kunlari — Toshkent bo'yicha", () => {
    assert.equal(tashkentDateKey(new Date("2026-11-30T18:59:59.999Z")), "2026-11-30")
    assert.equal(tashkentDateKey(new Date("2026-11-30T19:00:00.000Z")), "2026-12-01")
    const now = new Date("2026-11-30T18:00:00.000Z") // Toshkentda 23:00
    assert.equal(calendarDaysUntil(new Date("2026-11-30T19:30:00.000Z"), now), 1) // ertaga 00:30
    assert.equal(calendarDaysUntil(new Date("2026-11-30T05:00:00.000Z"), now), 0)
    assert.equal(calendarDaysUntil(new Date("2026-11-29T18:30:00.000Z"), now), -1)
  })
})

describe("maxfiy qiymatni shifrlash", () => {
  const key = Buffer.alloc(32, 1)

  it("ochiladi; har safar boshqa ko'rinish, asl matn ko'rinmaydi", () => {
    const first = encryptSecret("maxfiy-token", key)
    const second = encryptSecret("maxfiy-token", key)
    assert.notEqual(first, second)
    assert.match(first, /^v1\.[\w-]+\.[\w-]+\.[\w-]+$/)
    assert.ok(!first.includes("maxfiy"))
    assert.equal(decryptSecret(first, key), "maxfiy-token")
  })

  it("boshqa kalit, buzilgan yoki noma'lum format — null", () => {
    const sealed = encryptSecret("maxfiy-token", key)
    assert.equal(decryptSecret(sealed, Buffer.alloc(32, 2)), null)
    const parts = sealed.split(".")
    parts[3] = Buffer.from("boshqa").toString("base64url")
    assert.equal(decryptSecret(parts.join("."), key), null)
    assert.equal(decryptSecret("v2.a.b.c", key), null)
    assert.equal(decryptSecret("matn", key), null)
  })
})

describe("Telegram mijozi", () => {
  const TOKEN = "123456789:AAEsecretsecretsecretsecretsecret"
  const requests: { url: string; body: unknown }[] = []
  const respond = (status: number, data: unknown) => async (url: string | URL | Request, init?: RequestInit) => {
    requests.push({ url: String(url), body: JSON.parse(String(init?.body)) })
    return new Response(JSON.stringify(data), { status })
  }
  const client = (fetch: typeof globalThis.fetch) => createTelegramClient({ baseUrl: "https://telegram.test", fetch })

  it("getMe: bot nomi; rad etilgan token — null", async () => {
    requests.length = 0
    const ok = client(respond(200, { ok: true, result: { username: "demo_bot" } }) as typeof fetch)
    assert.equal(await ok.getBotUsername(TOKEN), "demo_bot")
    assert.equal(requests[0]!.url, `https://telegram.test/bot${TOKEN}/getMe`)
    assert.equal(await client(respond(401, { ok: false }) as typeof fetch).getBotUsername(TOKEN), null)
    assert.equal(await client(respond(404, { ok: false }) as typeof fetch).getBotUsername(TOKEN), null)
  })

  it("Telegram ishlamasa — TelegramUnavailableError, xabarda token yo'q", async () => {
    const failing = [
      respond(502, null),
      respond(429, { ok: false }),
      respond(200, { ok: true, result: {} }),
      async () => {
        throw new Error(`connect failed https://telegram.test/bot${TOKEN}/getMe`)
      },
    ]
    for (const fetch of failing) {
      await assert.rejects(client(fetch as typeof globalThis.fetch).getBotUsername(TOKEN), (error: Error) => {
        assert.ok(error instanceof TelegramUnavailableError)
        assert.ok(!error.message.includes(TOKEN) && !String(error.stack).includes(TOKEN))
        return true
      })
    }
  })

  it("sendMessage: yuborildi — true; rad etildi yoki tarmoq xatosi — false", async () => {
    requests.length = 0
    assert.equal(await client(respond(200, { ok: true }) as typeof fetch).sendMessage(TOKEN, "-100123", "Salom"), true)
    assert.deepEqual(requests[0]!.body, { chat_id: "-100123", text: "Salom", disable_web_page_preview: true })
    assert.equal(await client(respond(403, { ok: false }) as typeof fetch).sendMessage(TOKEN, "-100123", "Salom"), false)
    assert.equal(await client(respond(500, null) as typeof fetch).sendMessage(TOKEN, "-100123", "Salom"), false)
    const offline = (async () => {
      throw new TypeError("fetch failed")
    }) as typeof fetch
    assert.equal(await client(offline).sendMessage(TOKEN, "-100123", "Salom"), false)
  })
})

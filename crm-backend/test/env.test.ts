import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { deploymentWarnings, isCookieSecure, loadEnv } from "../src/config/env.ts"

const LOCAL_URI = "mongodb://127.0.0.1:27027/?replicaSet=rs0"

describe("loadEnv", () => {
  it("faqat MONGODB_URI bilan — qolganlari standart qiymatlar", () => {
    const env = loadEnv({ MONGODB_URI: LOCAL_URI })
    assert.equal(env.MONGODB_URI, LOCAL_URI)
    assert.equal(env.NODE_ENV, "development")
    assert.equal(env.PORT, 4000)
    assert.equal(env.HOST, "127.0.0.1")
    assert.equal(env.MONGODB_DB, "crm")
    assert.equal(env.LOG_LEVEL, "info")
    assert.equal(env.TRUST_PROXY, 0)
    assert.equal(env.DNS_SERVERS, undefined)
  })

  it("bo'sh qiymat (`PORT=`) — standart qiymat ishlaydi", () => {
    const env = loadEnv({ MONGODB_URI: LOCAL_URI, PORT: "", DNS_SERVERS: "  " })
    assert.equal(env.PORT, 4000)
    assert.equal(env.DNS_SERVERS, undefined)
  })

  it("satrlar to'g'ri turga o'giriladi", () => {
    const env = loadEnv({ MONGODB_URI: LOCAL_URI, PORT: "5000", TRUST_PROXY: "1", DNS_SERVERS: "8.8.8.8, 1.1.1.1" })
    assert.equal(env.PORT, 5000)
    assert.equal(env.TRUST_PROXY, 1)
    assert.deepEqual(env.DNS_SERVERS, ["8.8.8.8", "1.1.1.1"])
  })

  it("MONGODB_URI yo'q — aniq xabar", () => {
    assert.throws(() => loadEnv({}), /MONGODB_URI/)
  })

  it("noto'g'ri manzil — xabarda parol ko'rinmaydi", () => {
    assert.throws(
      () => loadEnv({ MONGODB_URI: "postgres://admin:juda-maxfiy@db.test/crm" }),
      (error: Error) => error.message.includes("MONGODB_URI") && !error.message.includes("juda-maxfiy")
    )
  })

  it("noto'g'ri PORT, NODE_ENV, baza nomi va DNS", () => {
    assert.throws(() => loadEnv({ MONGODB_URI: LOCAL_URI, PORT: "99999" }), /PORT/)
    assert.throws(() => loadEnv({ MONGODB_URI: LOCAL_URI, NODE_ENV: "staging" }), /NODE_ENV/)
    assert.throws(() => loadEnv({ MONGODB_URI: LOCAL_URI, MONGODB_DB: "crm baza" }), /MONGODB_DB/)
    assert.throws(() => loadEnv({ MONGODB_URI: LOCAL_URI, DNS_SERVERS: "dns.google" }), /DNS_SERVERS/)
  })

  it("SETTINGS_ENCRYPTION_KEY: 32 bayt — Buffer; boshqa uzunlik — xato, kalit xabarda yo'q", () => {
    const key = Buffer.alloc(32, 7).toString("base64")
    assert.equal(loadEnv({ MONGODB_URI: LOCAL_URI, SETTINGS_ENCRYPTION_KEY: key }).SETTINGS_ENCRYPTION_KEY?.length, 32)
    assert.equal(loadEnv({ MONGODB_URI: LOCAL_URI, SETTINGS_ENCRYPTION_KEY: "" }).SETTINGS_ENCRYPTION_KEY, undefined)
    const short = Buffer.alloc(16, 7).toString("base64")
    assert.throws(
      () => loadEnv({ MONGODB_URI: LOCAL_URI, SETTINGS_ENCRYPTION_KEY: short }),
      (error: Error) => error.message.includes("SETTINGS_ENCRYPTION_KEY") && !error.message.includes(short)
    )
  })

  it("JOBS_ENABLED standart — o'chiq; PANEL_URL oxiridagi / olib tashlanadi", () => {
    assert.equal(loadEnv({ MONGODB_URI: LOCAL_URI }).JOBS_ENABLED, false)
    assert.equal(loadEnv({ MONGODB_URI: LOCAL_URI, JOBS_ENABLED: "true" }).JOBS_ENABLED, true)
    assert.throws(() => loadEnv({ MONGODB_URI: LOCAL_URI, JOBS_ENABLED: "yes" }), /JOBS_ENABLED/)
    assert.equal(loadEnv({ MONGODB_URI: LOCAL_URI, PANEL_URL: "https://panel.demo.test/" }).PANEL_URL, "https://panel.demo.test")
    assert.throws(() => loadEnv({ MONGODB_URI: LOCAL_URI, PANEL_URL: "ftp://panel.demo.test" }), /PANEL_URL/)
  })
})

describe("deploymentWarnings", () => {
  const env = (extra: Record<string, string> = {}) => loadEnv({ MONGODB_URI: "mongodb://127.0.0.1:27027", ...extra })
  const PROD = { NODE_ENV: "production", TRUST_PROXY: "1", PANEL_URL: "https://panel.markaz.test" }

  it("to'g'ri production (nginx orqasida) va lokal ishga tushirish — ogohlantirish yo'q", () => {
    assert.deepEqual(deploymentWarnings(env(PROD)), [])
    assert.deepEqual(deploymentWarnings(env()), [])
    assert.equal(isCookieSecure(env(PROD)), true)
    assert.equal(isCookieSecure(env()), false)
  })

  it("production'da TRUST_PROXY=0 — login cheklovi haqida", () => {
    const warnings = deploymentWarnings(env({ ...PROD, TRUST_PROXY: "0" }))
    assert.equal(warnings.length, 1)
    assert.match(warnings[0]!, /TRUST_PROXY=0/)
  })

  it("NODE_ENV unutilgan, lekin proxy orqasida — cookie Secure emas va development rejimi", () => {
    const warnings = deploymentWarnings(env({ TRUST_PROXY: "1" }))
    assert.equal(warnings.length, 2)
    assert.match(warnings.join(" | "), /Secure emas/)
    assert.match(warnings.join(" | "), /development/)
  })

  it("production'da COOKIE_SECURE=false yoki PANEL_URL yo'q", () => {
    assert.match(deploymentWarnings(env({ ...PROD, COOKIE_SECURE: "false" })).join(" | "), /Secure emas/)
    const { PANEL_URL: _panelUrl, ...noPanel } = PROD
    assert.match(deploymentWarnings(env(noPanel)).join(" | "), /PANEL_URL/)
  })
})

import assert from "node:assert/strict"
import { after, before, describe, it } from "node:test"

import { createApp } from "../src/app.ts"
import { connectMongo, disconnectMongo, pingMongo } from "../src/db/mongo.ts"
import { startTestMongo, type TestMongo } from "./helpers/mongo.ts"
import { listen, silentLogger, type TestServer } from "./helpers/server.ts"

describe("ilova (haqiqiy MongoDB bilan)", () => {
  let mongo: TestMongo
  let server: TestServer

  before(async () => {
    mongo = await startTestMongo()
    await connectMongo({ uri: mongo.uri, dbName: "crm_test", logger: silentLogger })
    server = await listen(createApp({ logger: silentLogger }))
  })

  after(async () => {
    await server?.close()
    await disconnectMongo()
    await mongo?.stop()
  })

  it("GET /api/health — 200, baza ishlayapti", async () => {
    const response = await fetch(`${server.url}/api/health`)
    assert.equal(response.status, 200)
    assert.deepEqual(await response.json(), { status: "ok", db: "up" })
  })

  it("xavfsizlik sarlavhalari: no-store, request id, X-Powered-By yo'q", async () => {
    const response = await fetch(`${server.url}/api/health`)
    assert.equal(response.headers.get("cache-control"), "no-store")
    assert.match(response.headers.get("x-request-id") ?? "", /^[0-9a-f-]{36}$/)
    assert.equal(response.headers.get("x-powered-by"), null)
    assert.equal(response.headers.get("x-content-type-options"), "nosniff")
  })

  it("noma'lum yo'l — 404 JSON (/api ichida ham, tashqarisida ham)", async () => {
    for (const path of ["/api/yoq", "/yoq"]) {
      const response = await fetch(`${server.url}${path}`)
      assert.equal(response.status, 404)
      assert.deepEqual(await response.json(), { code: "not_found" })
    }
  })

  it("buzuq JSON — 400 validation", async () => {
    const response = await fetch(`${server.url}/api/health`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{buzuq",
    })
    assert.equal(response.status, 400)
    assert.deepEqual(await response.json(), { code: "validation" })
  })

  it("pingMongo — ulangan bo'lsa true", async () => {
    assert.equal(await pingMongo(), true)
  })
})

describe("ilova (baza ishlamayotganda)", () => {
  it("GET /api/health — 503, db: down", async () => {
    const server = await listen(createApp({ logger: silentLogger, checkDb: async () => false }))
    try {
      const response = await fetch(`${server.url}/api/health`)
      assert.equal(response.status, 503)
      assert.deepEqual(await response.json(), { status: "error", db: "down" })
    } finally {
      await server.close()
    }
  })
})

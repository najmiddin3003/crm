import assert from "node:assert/strict"
import { after, before, describe, it } from "node:test"

import express from "express"
import { pinoHttp } from "pino-http"
import { z } from "zod"

import { errorHandler, notFoundHandler } from "../src/http/error-handler.ts"
import { AppError } from "../src/http/errors.ts"
import { parseOrThrow } from "../src/http/validate.ts"
import { listen, silentLogger, type TestServer } from "./helpers/server.ts"

describe("errorHandler", () => {
  let server: TestServer

  before(async () => {
    const app = express()
    app.use(pinoHttp({ logger: silentLogger }))
    app.use(express.json({ limit: "1kb" }))
    app.get("/conflict", () => {
      throw new AppError("conflict")
    })
    app.get("/forbidden", async () => {
      await Promise.resolve()
      throw new AppError("forbidden", "Hisob bloklangan")
    })
    app.post("/validate", (req, res) => {
      res.json(parseOrThrow(z.object({ reason: z.string().trim().min(3) }), req.body))
    })
    app.get("/boom", () => {
      throw new Error("ichki sir: mongodb://admin:parol@db")
    })
    app.use(notFoundHandler)
    app.use(errorHandler)
    server = await listen(app)
  })

  after(() => server.close())

  async function call(path: string, init?: RequestInit) {
    const response = await fetch(`${server.url}${path}`, init)
    return { status: response.status, body: (await response.json()) as Record<string, unknown> }
  }

  const postJson = (body: string): RequestInit => ({
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
  })

  it("AppError — o'z statusi va kodi, xabarsiz", async () => {
    assert.deepEqual(await call("/conflict"), { status: 409, body: { code: "conflict" } })
  })

  it("async xato ham ushlanadi; ochiq xabar yuboriladi", async () => {
    assert.deepEqual(await call("/forbidden"), {
      status: 403,
      body: { code: "forbidden", message: "Hisob bloklangan" },
    })
  })

  it("validation — fieldErrors bilan", async () => {
    assert.deepEqual(await call("/validate", postJson('{"reason":" a "}')), {
      status: 400,
      body: { code: "validation", fieldErrors: { reason: "invalid" } },
    })
    assert.deepEqual(await call("/validate", postJson("{}")), {
      status: 400,
      body: { code: "validation", fieldErrors: { reason: "required" } },
    })
  })

  it("buzuq JSON — 400, katta tana — 413", async () => {
    assert.deepEqual(await call("/validate", postJson("{buzuq")), { status: 400, body: { code: "validation" } })
    const big = JSON.stringify({ reason: "x".repeat(2_000) })
    assert.deepEqual(await call("/validate", postJson(big)), { status: 413, body: { code: "validation" } })
  })

  it("kutilmagan xato — 500 unknown, ichki tafsilot chiqmaydi", async () => {
    const result = await call("/boom")
    assert.deepEqual(result, { status: 500, body: { code: "unknown" } })
  })

  it("noma'lum yo'l — 404 not_found", async () => {
    assert.deepEqual(await call("/yoq"), { status: 404, body: { code: "not_found" } })
  })
})

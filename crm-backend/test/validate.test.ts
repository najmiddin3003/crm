import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { z } from "zod"

import { AppError } from "../src/http/errors.ts"
import { parseOrThrow } from "../src/http/validate.ts"

const schema = z.object({
  name: z.string().trim().min(1),
  email: z.email().nullable(),
  contact: z.object({ phone: z.string().regex(/^\+998 \d{2} \d{3} \d{2} \d{2}$/) }),
  date: z.iso.datetime().refine((value) => Date.parse(value) <= Date.now(), { params: { code: "future" } }),
  note: z.string().refine(() => false, { params: { code: "nomalum_kod" } }).optional(),
})

const valid = {
  name: "Ilm Markazi",
  email: null,
  contact: { phone: "+998 00 123 45 67" },
  date: "2026-01-15T10:00:00.000Z",
}

function fieldErrorsOf(input: unknown) {
  try {
    parseOrThrow(schema, input)
  } catch (error) {
    assert.ok(error instanceof AppError)
    assert.equal(error.code, "validation")
    assert.equal(error.status, 400)
    return error.fieldErrors
  }
  assert.fail("validation xatosi kutilgan edi")
}

describe("parseOrThrow", () => {
  it("to'g'ri ma'lumot — tozalangan qiymat qaytadi", () => {
    assert.deepEqual(parseOrThrow(schema, { ...valid, name: "  Ilm Markazi  " }), valid)
  })

  it("yo'q yoki bo'sh maydon — required", () => {
    assert.deepEqual(fieldErrorsOf({ ...valid, name: "   " }), { name: "required" })
    const { name: _name, ...withoutName } = valid
    assert.deepEqual(fieldErrorsOf(withoutName), { name: "required" })
  })

  it("noto'g'ri qiymat — invalid, ichma-ich maydon nuqta bilan", () => {
    assert.deepEqual(fieldErrorsOf({ ...valid, email: "pochta", contact: { phone: "123" } }), {
      email: "invalid",
      "contact.phone": "invalid",
    })
  })

  it("maxsus qoida kodi (params.code) — o'zi; noma'lum kod — invalid", () => {
    assert.deepEqual(fieldErrorsOf({ ...valid, date: "2999-01-01T00:00:00.000Z" }), { date: "future" })
    assert.deepEqual(fieldErrorsOf({ ...valid, note: "x" }), { note: "invalid" })
  })

  it("tana obyekt emas — fieldErrors'siz validation", () => {
    assert.equal(fieldErrorsOf("matn"), undefined)
    assert.equal(fieldErrorsOf(null), undefined)
  })
})

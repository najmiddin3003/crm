import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { parseCookies } from "../src/http/cookies.ts"

describe("parseCookies", () => {
  it("oddiy holat, bo'shliqlar, qo'shtirnoq, kodlangan qiymat", () => {
    const cookies = parseCookies(' a=1;b = 2 ; c="3"; d=%D0%BE%E2%80%98; e=x=y ')
    assert.deepEqual(Object.fromEntries(cookies), { a: "1", b: "2", c: "3", d: "о‘", e: "x=y" })
  })

  it("bir xil nom — birinchisi; buzilgan kodlash va nomsiz qism — tashlanadi", () => {
    const cookies = parseCookies("s=birinchi; s=ikkinchi; bad=%E0%A4%A; =x; noeq")
    assert.deepEqual(Object.fromEntries(cookies), { s: "birinchi" })
  })

  it("sarlavha yo'q", () => {
    assert.equal(parseCookies(undefined).size, 0)
    assert.equal(parseCookies("").size, 0)
  })
})

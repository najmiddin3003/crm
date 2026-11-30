import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { DEFAULT_SCRYPT_PARAMS, hashPassword, verifyPassword } from "../src/modules/auth/password.ts"

// Testlarda tezroq parametrlar (tekshiruv xeshdagi parametrlar bilan bajariladi).
const FAST = { N: 2 ** 10, r: 8, p: 1 }

describe("parol xeshi (scrypt)", () => {
  it("to'g'ri parol — true, noto'g'ri — false", async () => {
    const stored = await hashPassword("demo1234", FAST)
    assert.equal(await verifyPassword("demo1234", stored), true)
    assert.equal(await verifyPassword("demo12345", stored), false)
    assert.equal(await verifyPassword("", stored), false)
  })

  it("format: scrypt$N$r$p$salt$hash, har safar boshqa salt", async () => {
    const first = await hashPassword("demo1234", FAST)
    const second = await hashPassword("demo1234", FAST)
    assert.match(first, /^scrypt\$1024\$8\$1\$[A-Za-z0-9_-]{22}\$[A-Za-z0-9_-]{86}$/)
    assert.notEqual(first, second)
    assert.ok(!first.includes("demo1234"))
  })

  it("standart parametrlar xesh ichiga yoziladi", async () => {
    const stored = await hashPassword("demo1234")
    const { N, r, p } = DEFAULT_SCRYPT_PARAMS
    assert.ok(stored.startsWith(`scrypt$${N}$${r}$${p}$`))
    assert.equal(await verifyPassword("demo1234", stored), true)
  })

  it("xesh yo'q yoki buzilgan — false (xato tashlamaydi)", async () => {
    const stored = await hashPassword("demo1234", FAST)
    const parts = stored.split("$")
    for (const broken of [
      null,
      undefined,
      "",
      "demo1234",
      stored.replace("scrypt$", "bcrypt$"),
      [...parts.slice(0, 1), "1000", ...parts.slice(2)].join("$"), // N 2 ning darajasi emas
      [...parts.slice(0, 1), String(2 ** 30), ...parts.slice(2)].join("$"), // juda katta N
      parts.slice(0, 5).join("$"),
      `${stored}$ortiqcha`,
    ]) {
      assert.equal(await verifyPassword("demo1234", broken), false, String(broken))
    }
  })

  it("Unicode bir xil ko'rinishga keltiriladi (NFKC)", async () => {
    const stored = await hashPassword("parolΩ", FAST) // Ohm belgisi → yunoncha Omega
    assert.equal(await verifyPassword("parolΩ", stored), true)
  })
})

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { describe, it } from "node:test"

import { resolvePermissions, ROLE_PERMISSIONS } from "../src/config/rbac.ts"

const read = (relative: string) =>
  readFileSync(new URL(relative, import.meta.url), "utf8").replaceAll("\r\n", "\n")

describe("rbac", () => {
  it("backenddagi jadval paneldagi bilan aynan bir xil", () => {
    assert.equal(
      read("../src/config/rbac.ts"),
      read("../../crm-sotuv-paneli/src/config/rbac.ts"),
      "src/config/rbac.ts panel nusxasidan farq qiladi — ikkalasini bir xil yangilang"
    )
  })

  it("topshirilgan huquq faqat IT xodimiga qo'shiladi", () => {
    assert.ok(resolvePermissions("it", ["users:manage"]).includes("users:manage"))
    assert.ok(!resolvePermissions("sales", ["users:manage"]).includes("users:manage"))
    assert.ok(!resolvePermissions("it", ["finance:view"]).includes("finance:view"))
    assert.deepEqual(resolvePermissions("director"), [...ROLE_PERMISSIONS.director])
  })
})

import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { pickDnsServers } from "../src/db/mongo.ts"

describe("pickDnsServers", () => {
  const SRV = "mongodb+srv://user:pass@cluster0.example.test/"

  it("oddiy mongodb:// — DNS o'zgarmaydi", () => {
    assert.equal(pickDnsServers("mongodb://127.0.0.1:27027", ["127.0.0.1"]), null)
    assert.equal(pickDnsServers("mongodb://127.0.0.1:27027", ["127.0.0.1"], ["9.9.9.9"]), null)
  })

  it("srv + tizim DNS'i faqat lokal — ochiq DNS", () => {
    assert.deepEqual(pickDnsServers(SRV, ["127.0.0.1"]), ["8.8.8.8", "1.1.1.1"])
    assert.deepEqual(pickDnsServers(SRV, ["::1", "[::1]:53"]), ["8.8.8.8", "1.1.1.1"])
    assert.deepEqual(pickDnsServers(SRV, []), ["8.8.8.8", "1.1.1.1"])
  })

  it("srv + oddiy tizim DNS'i — o'zgarmaydi", () => {
    assert.equal(pickDnsServers(SRV, ["192.168.1.1"]), null)
  })

  it("DNS_SERVERS berilgan bo'lsa — doim o'shalar", () => {
    assert.deepEqual(pickDnsServers(SRV, ["192.168.1.1"], ["9.9.9.9"]), ["9.9.9.9"])
  })
})

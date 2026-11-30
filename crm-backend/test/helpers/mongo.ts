/**
 * Testlar uchun vaqtinchalik MongoDB (replica set, tasodifiy port).
 * Ma'lumot `crm-backend/.tmp/` ichida, test tugagach o'chiriladi.
 */
import { mkdirSync, mkdtempSync, rmSync } from "node:fs"
import path from "node:path"

import { MongoMemoryReplSet } from "mongodb-memory-server-core"

import { LOCAL_MONGOD_VERSION, mongodBinaryPath } from "../../scripts/mongod-binary.ts"

const TMP_ROOT = path.resolve(import.meta.dirname, "..", "..", ".tmp")

export interface TestMongo {
  uri: string
  stop: () => Promise<void>
}

export async function startTestMongo(): Promise<TestMongo> {
  mkdirSync(TMP_ROOT, { recursive: true })
  const dbPath = mkdtempSync(path.join(TMP_ROOT, "mongo-"))
  const replSet = await MongoMemoryReplSet.create({
    binary: { version: LOCAL_MONGOD_VERSION, systemBinary: mongodBinaryPath() },
    replSet: { count: 1, storageEngine: "wiredTiger", ip: "127.0.0.1" },
    instanceOpts: [{ dbPath }],
  })
  return {
    uri: replSet.getUri(),
    stop: async () => {
      await replSet.stop()
      rmSync(dbPath, { recursive: true, force: true })
    },
  }
}

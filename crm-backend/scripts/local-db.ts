/**
 * Lokal MongoDB (faqat development uchun): `npm run db:local`
 *
 * - Bitta a'zoli replica set `rs0` (Sotildi → markaz kabi amallar tranzaksiya talab qiladi).
 * - Ma'lumot `crm-backend/.mongo-data/` da saqlanadi (gitignore), loglar — `.mongo-data/mongod.log`.
 * - Faqat 127.0.0.1 da ochiladi. To'xtatish: Ctrl+C.
 *
 * .env: MONGODB_URI=mongodb://127.0.0.1:27027/?replicaSet=rs0
 */
import { spawn } from "node:child_process"
import { existsSync, mkdirSync } from "node:fs"
import path from "node:path"
import { setTimeout as sleep } from "node:timers/promises"

import mongoose from "mongoose"

import { mongodBinaryPath } from "./mongod-binary.ts"

const port = Number(process.env.LOCAL_DB_PORT ?? 27027)
const replSet = "rs0"
const dataDir = path.resolve(import.meta.dirname, "..", ".mongo-data")
const binary = mongodBinaryPath()

if (binary.includes(path.sep) && !existsSync(binary)) {
  console.error(`mongod topilmadi: ${binary}\nMONGOD_BINARY env bilan to'g'ri yo'lni ko'rsating.`)
  process.exit(1)
}
mkdirSync(dataDir, { recursive: true })

const child = spawn(
  binary,
  [
    "--dbpath", dataDir,
    "--port", String(port),
    "--bind_ip", "127.0.0.1",
    "--replSet", replSet,
    "--logpath", path.join(dataDir, "mongod.log"),
    "--logappend",
  ],
  { stdio: ["ignore", "ignore", "inherit"] }
)

let stopping = false
child.on("exit", (code) => {
  if (!stopping) {
    console.error(
      `mongod to'xtadi (kod ${code}). Port ${port} band bo'lishi mumkin — log: ${path.join(dataDir, "mongod.log")}`
    )
  }
  process.exit(stopping ? 0 : 1)
})

const { MongoClient } = mongoose.mongo
const client = new MongoClient(`mongodb://127.0.0.1:${port}/?directConnection=true`, {
  serverSelectionTimeoutMS: 1_000,
})

async function connectWithRetry() {
  for (let attempt = 0; attempt < 30; attempt++) {
    try {
      await client.connect()
      return
    } catch {
      await sleep(1_000)
    }
  }
  throw new Error("mongod 30 soniyada javob bermadi")
}

async function ensureReplicaSet() {
  const admin = client.db("admin")
  try {
    await admin.command({ replSetGetStatus: 1 })
  } catch (error) {
    if ((error as { codeName?: string }).codeName !== "NotYetInitialized") throw error
    await admin.command({ replSetInitiate: { _id: replSet, members: [{ _id: 0, host: `127.0.0.1:${port}` }] } })
    console.log(`Replica set "${replSet}" yaratildi`)
  }
  for (let attempt = 0; attempt < 30; attempt++) {
    const hello = await admin.command({ hello: 1 })
    if (hello.isWritablePrimary) return
    await sleep(500)
  }
  throw new Error("Replica set primary holatiga o'tmadi")
}

async function stop() {
  if (stopping) return
  stopping = true
  try {
    await client.db("admin").command({ shutdown: 1 })
  } catch {
    // shutdown buyrug'idan keyin ulanish uziladi — bu kutilgan holat
  }
  setTimeout(() => child.kill(), 5_000).unref()
}
process.once("SIGINT", () => void stop())
process.once("SIGTERM", () => void stop())

try {
  await connectWithRetry()
  await ensureReplicaSet()
  console.log(`Lokal MongoDB tayyor: mongodb://127.0.0.1:${port}/?replicaSet=${replSet}`)
  console.log(`Ma'lumotlar: ${dataDir}  ·  To'xtatish: Ctrl+C`)
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  await stop()
}

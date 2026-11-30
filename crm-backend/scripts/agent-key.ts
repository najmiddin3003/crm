/**
 * Server metrika agenti uchun kalit: `npm run agent:key -- <server nomi>`
 * Kalit faqat shu yerda bir marta ko'rsatiladi, bazada uning xeshi saqlanadi. Qayta chaqirilsa —
 * yangi kalit, eskisi ishlamay qoladi. Bekor qilish: `npm run agent:key -- <server nomi> --revoke`.
 */
import { pino } from "pino"

import { loadEnv } from "../src/config/env.ts"
import { connectMongo, disconnectMongo } from "../src/db/mongo.ts"
import { Server } from "../src/modules/infrastructure/server.model.ts"
import { generateAgentKey, hashAgentKey } from "../src/modules/monitoring/agent.ts"

async function main(): Promise<void> {
  const args = process.argv.slice(2)
  const revoke = args.includes("--revoke")
  const name = args.find((arg) => !arg.startsWith("--"))
  if (!name) {
    console.error("Foydalanish: npm run agent:key -- <server nomi> [--revoke]")
    process.exitCode = 1
    return
  }

  const env = loadEnv()
  await connectMongo({
    uri: env.MONGODB_URI,
    dbName: env.MONGODB_DB,
    dnsServers: env.DNS_SERVERS,
    autoIndex: false,
    logger: pino({ level: "warn" }),
  })
  try {
    const server = await Server.findOne({ name }, { name: 1 }).lean()
    if (!server) {
      console.error(`"${name}" nomli server topilmadi`)
      process.exitCode = 1
      return
    }
    if (revoke) {
      await Server.updateOne({ _id: server._id }, { $unset: { agentKeyHash: 1 } })
      console.log(`${name}: agent kaliti bekor qilindi`)
      return
    }
    const key = generateAgentKey()
    await Server.updateOne({ _id: server._id }, { $set: { agentKeyHash: hashAgentKey(key) } })
    console.log(`${name} uchun agent kaliti (faqat hozir ko'rsatiladi, saqlab qo'ying):\n\n  ${key}\n`)
    console.log("Serverda: agent/metrics-agent.sh ni o'rnating, CRM_AGENT_KEY va CRM_API_URL ni bering (README → Monitoring).")
  } finally {
    await disconnectMongo()
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})

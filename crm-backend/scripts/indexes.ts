/**
 * Sxemalardagi indekslarni bazada yaratish: `npm run db:indexes`
 * Production'da avtomatik indeks yaratish o'chirilgan — har deploydan keyin shu buyruq ishga tushiriladi.
 * Bor indekslar o'chirilmaydi.
 */
import { pino } from "pino"

import { loadEnv } from "../src/config/env.ts"
import { ALL_MODELS, createAllIndexes } from "../src/db/models.ts"
import { connectMongo, disconnectMongo } from "../src/db/mongo.ts"

async function main(): Promise<void> {
  const env = loadEnv()
  await connectMongo({
    uri: env.MONGODB_URI,
    dbName: env.MONGODB_DB,
    dnsServers: env.DNS_SERVERS,
    autoIndex: false,
    logger: pino({ level: "warn" }),
  })
  try {
    await createAllIndexes()
    const collections = [...new Set(ALL_MODELS.map((model) => model.collection))]
    console.log(`"${env.MONGODB_DB}" bazasida indekslar:`)
    for (const collection of collections) {
      const indexes = await collection.indexes()
      console.log(`  ${collection.collectionName.padEnd(18)} ${indexes.map((index) => index.name).join(", ")}`)
    }
  } finally {
    await disconnectMongo()
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})

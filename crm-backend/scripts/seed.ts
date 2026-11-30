/**
 * Demo ma'lumotlarni bazaga yuklash (faqat development):
 *
 *   npm run db:seed                    — bo'sh bazaga
 *   npm run db:seed -- --reset         — bor ma'lumot o'chadi va qaytadan yuklanadi
 *   npm run db:seed -- --keep-dates    — sanalar bugunga surilmaydi (nusxadagidek)
 *   npm run db:seed -- --from <papka>  — boshqa demo-data papkasi
 *
 * NODE_ENV=production bo'lsa ishlamaydi.
 */
import path from "node:path"
import { parseArgs } from "node:util"

import { pino } from "pino"

import { loadEnv } from "../src/config/env.ts"
import { connectMongo, disconnectMongo } from "../src/db/mongo.ts"
import { DEMO_PASSWORD, loadDemoData, seedDatabase, SeedNotEmptyError } from "../src/db/seed.ts"

const DEFAULT_DIR = path.resolve(import.meta.dirname, "..", "..", "crm-sotuv-paneli", "demo-data")

async function main(): Promise<number> {
  const { values } = parseArgs({
    options: {
      reset: { type: "boolean", default: false },
      "keep-dates": { type: "boolean", default: false },
      from: { type: "string" },
    },
  })

  const env = loadEnv()
  if (env.NODE_ENV === "production") {
    console.error("Demo ma'lumotlar production bazasiga yuklanmaydi (NODE_ENV=production).")
    return 1
  }

  const dir = path.resolve(values.from ?? DEFAULT_DIR)
  const data = loadDemoData(dir)

  await connectMongo({
    uri: env.MONGODB_URI,
    dbName: env.MONGODB_DB,
    dnsServers: env.DNS_SERVERS,
    autoIndex: false,
    logger: pino({ level: "warn" }),
  })
  try {
    const result = await seedDatabase(data, { reset: values.reset, shift: !values["keep-dates"] })
    console.log(`Demo ma'lumotlar "${env.MONGODB_DB}" bazasiga yuklandi:`)
    for (const [name, count] of Object.entries(result.counts)) console.log(`  ${name.padEnd(18)} ${count}`)
    console.log(
      values["keep-dates"]
        ? "Sanalar o'zgartirilmadi."
        : `Sanalar bugungi kunga nisbatan surildi (${result.shiftedDays} kun).`
    )
    console.log(`Barcha demo hisoblar paroli: ${DEMO_PASSWORD}`)
    return 0
  } catch (error) {
    if (error instanceof SeedNotEmptyError) {
      console.error(`${error.message}\nQaytadan yuklash (bor ma'lumot o'chadi): npm run db:seed -- --reset`)
    } else {
      console.error(error instanceof Error ? error.message : error)
    }
    return 1
  } finally {
    await disconnectMongo()
  }
}

main().then(
  (code) => {
    process.exitCode = code
  },
  (error: unknown) => {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
  }
)

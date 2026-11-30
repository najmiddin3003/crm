/**
 * Xodimlar (serverda, panelda parol yo'q):
 *
 *   npm run user -- create-director --email boss@markaz.uz --name "Ism Familiya" --phone "+998 90 123 45 67"
 *   npm run user -- set-password <email>
 *
 * Parol klaviaturadan ikki marta so'raladi (ekranda ko'rinmaydi, buyruqlar tarixiga tushmaydi).
 * Skriptlarda: parolni stdin orqali bering — `printf '%s\n' "$PAROL" | npm run user -- set-password ...`.
 */
import { createInterface } from "node:readline"

import { pino } from "pino"

import { loadEnv } from "../src/config/env.ts"
import { connectMongo, disconnectMongo } from "../src/db/mongo.ts"
import { AppError } from "../src/http/errors.ts"
import { checkPassword, createDirector, setPassword } from "../src/modules/users/user-admin.ts"

const USAGE = `Foydalanish:
  npm run user -- create-director --email <email> --name "<ism familiya>" --phone "<telefon>"
  npm run user -- set-password <email>`

function option(args: string[], name: string): string | undefined {
  const index = args.indexOf(`--${name}`)
  return index >= 0 ? args[index + 1] : undefined
}

/** Terminalda — yashirin kiritish; stdin quvur bo'lsa — keyingi qator. */
function readSecret(question: string): Promise<string> {
  const input = process.stdin
  if (!input.isTTY) {
    return new Promise((resolve, reject) => {
      const lines = createInterface({ input, terminal: false })
      lines.once("line", (line) => {
        resolve(line)
        lines.close()
      })
      lines.once("close", () => reject(new Error("Parol berilmadi")))
    })
  }
  return new Promise((resolve, reject) => {
    process.stdout.write(question)
    input.setRawMode(true)
    input.resume()
    input.setEncoding("utf8")
    let value = ""
    const finish = (error?: Error) => {
      input.setRawMode(false)
      input.pause()
      input.removeListener("data", onData)
      process.stdout.write("\n")
      if (error) reject(error)
      else resolve(value)
    }
    const onData = (chunk: string) => {
      for (const char of chunk) {
        if (char === "\r" || char === "\n") return finish()
        if (char === "\u0003") return finish(new Error("Bekor qilindi"))
        if (char === "\u007f" || char === "\b") value = value.slice(0, -1)
        else if (char >= " ") value += char
      }
    }
    input.on("data", onData)
  })
}

async function askPassword(): Promise<string> {
  const password = await readSecret("Yangi parol: ")
  const problem = checkPassword(password)
  if (problem) throw new Error(`Parol: ${problem}`)
  if (process.stdin.isTTY && (await readSecret("Yana bir marta: ")) !== password) {
    throw new Error("Parollar bir xil emas")
  }
  return password
}

async function main(): Promise<void> {
  const [command, ...args] = process.argv.slice(2)
  if (command !== "create-director" && command !== "set-password") {
    console.error(USAGE)
    process.exitCode = 1
    return
  }

  const director =
    command === "create-director"
      ? { email: option(args, "email") ?? "", fullName: option(args, "name") ?? "", phone: option(args, "phone") ?? "" }
      : null
  const email = director ? director.email : args.find((arg) => !arg.startsWith("--"))
  if (!email || (director && (!director.fullName || !director.phone))) {
    console.error(USAGE)
    process.exitCode = 1
    return
  }

  // Parol bazaga ulanishdan oldin so'raladi — kiritish paytida ulanish kutib turmaydi.
  const password = await askPassword()

  const env = loadEnv()
  await connectMongo({
    uri: env.MONGODB_URI,
    dbName: env.MONGODB_DB,
    dnsServers: env.DNS_SERVERS,
    autoIndex: false,
    logger: pino({ level: "warn" }),
  })
  try {
    if (director) {
      const created = await createDirector(director, password)
      console.log(`Direktor yaratildi: ${created.email}. Panelga shu email va parol bilan kiring.`)
    } else {
      const result = await setPassword(email, password)
      console.log(`${result.fullName}: parol o'rnatildi, yopilgan sessiyalar: ${result.closedSessions}.`)
    }
  } finally {
    await disconnectMongo()
  }
}

main().catch((error: unknown) => {
  if (error instanceof AppError && error.fieldErrors) {
    const fields = Object.entries(error.fieldErrors).map(([field, code]) => `${field}: ${code}`)
    console.error(`Noto'g'ri ma'lumot — ${fields.join(", ")}`)
  } else {
    console.error(error instanceof Error ? error.message : error)
  }
  process.exitCode = 1
})

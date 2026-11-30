/**
 * Demo ma'lumotlarni MongoDB'ga yuklash (faqat development va testlar uchun).
 * Manba: crm-sotuv-paneli/demo-data/*.json — panel demo bazasining nusxasi.
 *
 * Tartib: o'qish → _id takrori va bog'lanishlarni tekshirish → sanalarni bugunga surish →
 * har bir yozuvni sxema bo'yicha tekshirish → hammasi to'g'ri bo'lsa, BITTA tranzaksiyada yozish.
 * Biror xato bo'lsa — baza avvalgi holicha qoladi.
 *
 * Barcha demo hisoblarga bitta parol qo'yiladi (`DEMO_PASSWORD` — paneldagi demo bilan bir xil).
 */
import { readFileSync } from "node:fs"
import path from "node:path"

import mongoose from "mongoose"

import { hashPassword } from "../modules/auth/password.ts"
import {
  COLLECTION_MODELS,
  COLLECTION_NAMES,
  createAllIndexes,
  RUNTIME_MODELS,
  SETTINGS_MODELS,
  type AnyModel,
  type CollectionName,
} from "./models.ts"

/** Demo hisoblar paroli — panelning demo rejimidagi bilan bir xil (crm-sotuv-paneli: auth.mock.ts). */
export const DEMO_PASSWORD = "demo1234"

export type RawDoc = Record<string, unknown>

export interface DemoData {
  collections: Record<CollectionName, RawDoc[]>
  /** settings.json: `_id` — "staff_access" va "telegram". */
  settings: RawDoc[]
}

export class SeedError extends Error {
  override name = "SeedError"
}

export class SeedNotEmptyError extends SeedError {
  override name = "SeedNotEmptyError"
  readonly collections: string[]

  constructor(collections: string[]) {
    super(`Baza bo'sh emas (${collections.join(", ")}).`)
    this.collections = collections
  }
}

const DAY_MS = 86_400_000
const ISO_DATE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/
const SETTINGS = "settings"

// --- O'qish ---

function readArray(file: string): RawDoc[] {
  let parsed: unknown
  try {
    parsed = JSON.parse(readFileSync(file, "utf8"))
  } catch (error) {
    throw new SeedError(`${file} o'qib bo'lmadi: ${(error as Error).message}`)
  }
  const isObject = (item: unknown) => item !== null && typeof item === "object" && !Array.isArray(item)
  if (!Array.isArray(parsed) || !parsed.every(isObject)) throw new SeedError(`${file}: obyektlar massivi bo'lishi kerak`)
  return parsed as RawDoc[]
}

export function loadDemoData(dir: string): DemoData {
  const collections = Object.fromEntries(
    COLLECTION_NAMES.map((name) => [name, readArray(path.join(dir, `${name}.json`))])
  ) as Record<CollectionName, RawDoc[]>
  return { collections, settings: readArray(path.join(dir, `${SETTINGS}.json`)) }
}

// --- Sanalar ---

/** Nusxa qachon olingani: eng so'nggi `updatedAt` (demo bazada u eksport vaqtiga teng). */
export function findAnchor(data: DemoData): Date | null {
  let latest = Number.NEGATIVE_INFINITY
  for (const docs of Object.values(data.collections)) {
    for (const doc of docs) {
      const time = typeof doc.updatedAt === "string" ? Date.parse(doc.updatedAt) : Number.NaN
      if (time > latest) latest = time
    }
  }
  return Number.isFinite(latest) ? new Date(latest) : null
}

/** Barcha ISO sanalarni (ichma-ich ham) `offsetMs` ga suradi. Boshqa qiymatlar o'zgarmaydi. */
export function shiftDates<T>(value: T, offsetMs: number): T {
  if (typeof value === "string") {
    return (ISO_DATE.test(value) ? new Date(Date.parse(value) + offsetMs).toISOString() : value) as T
  }
  if (Array.isArray(value)) return value.map((item) => shiftDates(item, offsetMs)) as T
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, shiftDates(item, offsetMs)])) as T
  }
  return value
}

// --- Yaxlitlik ---

interface Reference {
  from: CollectionName | typeof SETTINGS
  path: string
  to: CollectionName
}

/** ID orqali bog'lanishlar (null — bog'lanmagan, tekshirilmaydi). */
const REFERENCES: readonly Reference[] = [
  { from: "centers", path: "managerId", to: "users" },
  { from: "centers", path: "leadId", to: "leads" },
  { from: "centers", path: "technical.serverId", to: "servers" },
  { from: "center_activities", path: "centerId", to: "centers" },
  { from: "center_activities", path: "actorId", to: "users" },
  { from: "domains", path: "centerId", to: "centers" },
  { from: "it_tasks", path: "centerId", to: "centers" },
  { from: "leads", path: "managerId", to: "users" },
  { from: "leads", path: "convertedCenterId", to: "centers" },
  { from: "lead_activities", path: "leadId", to: "leads" },
  { from: "lead_activities", path: "authorId", to: "users" },
  { from: "transactions", path: "centerId", to: "centers" },
  { from: "transactions", path: "createdById", to: "users" },
  { from: "transactions", path: "cancelledById", to: "users" },
  { from: "staff_activities", path: "actorId", to: "users" },
  { from: "staff_activities", path: "targetId", to: "users" },
  { from: SETTINGS, path: "delegatedTo", to: "users" },
  { from: SETTINGS, path: "delegatedById", to: "users" },
]

function valueAtPath(doc: RawDoc, dotted: string): unknown {
  let current: unknown = doc
  for (const key of dotted.split(".")) {
    if (current === null || typeof current !== "object") return undefined
    current = (current as RawDoc)[key]
  }
  return current
}

const docsOf = (data: DemoData, name: CollectionName | typeof SETTINGS) =>
  name === SETTINGS ? data.settings : data.collections[name]

export function findDuplicateIds(data: DemoData): string[] {
  const problems: string[] = []
  for (const name of [...COLLECTION_NAMES, SETTINGS] as const) {
    const seen = new Set<string>()
    for (const doc of docsOf(data, name)) {
      const id = String(doc._id)
      if (seen.has(id)) problems.push(`${name}: _id ${id} takrorlangan`)
      seen.add(id)
    }
  }
  return problems
}

export function findBrokenReferences(data: DemoData): string[] {
  const ids = new Map(COLLECTION_NAMES.map((name) => [name, new Set(data.collections[name].map((doc) => String(doc._id)))]))
  const problems: string[] = []
  for (const ref of REFERENCES) {
    const targets = ids.get(ref.to)
    for (const doc of docsOf(data, ref.from)) {
      const value = valueAtPath(doc, ref.path)
      if (value === null || value === undefined) continue
      if (!targets?.has(String(value))) {
        problems.push(`${ref.from} ${String(doc._id)}: ${ref.path} = ${String(value)} — ${ref.to} da topilmadi`)
      }
    }
  }
  return problems
}

/** Manbada bor, lekin sxemaga sig'magani uchun tashlab yuborilgan maydonlar. */
function droppedPaths(raw: unknown, saved: unknown, prefix = ""): string[] {
  if (raw === null || typeof raw !== "object") return []
  if (Array.isArray(raw)) {
    return raw.flatMap((item, index) =>
      droppedPaths(item, Array.isArray(saved) ? saved[index] : undefined, `${prefix}[${index}]`)
    )
  }
  const result: string[] = []
  for (const [key, value] of Object.entries(raw)) {
    const target = saved !== null && typeof saved === "object" ? (saved as RawDoc)[key] : undefined
    const here = prefix ? `${prefix}.${key}` : key
    if (target === undefined && value !== undefined) result.push(here)
    else result.push(...droppedPaths(value, target, here))
  }
  return result
}

/** Yozuvni sxema bo'yicha tekshiradi va bazaga yoziladigan ko'rinishga keltiradi (ObjectId, Date). */
async function prepare(model: AnyModel, raw: RawDoc, label: string): Promise<RawDoc> {
  const doc = new model(raw)
  try {
    await doc.validate()
  } catch (error) {
    throw new SeedError(`${label} ${String(raw._id)}: ${(error as Error).message}`)
  }
  const saved = doc.toObject({ depopulate: true }) as RawDoc
  const dropped = droppedPaths(raw, saved)
  if (dropped.length > 0) {
    throw new SeedError(`${label} ${String(raw._id)}: sxemada yo'q maydonlar — ${dropped.join(", ")}`)
  }
  return saved
}

// --- Yuklash ---

export interface SeedOptions {
  /** Bor ma'lumotni o'chirib, qaytadan yuklash. */
  reset?: boolean
  /** Sanalarni bugungi kunga nisbatan surish (standart — ha). */
  shift?: boolean
  now?: Date
  /** Barcha demo hisoblar paroli (standart — `DEMO_PASSWORD`). */
  password?: string
}

export interface SeedResult {
  counts: Record<string, number>
  /** Sanalar necha kunga surildi (0 — surilmadi). */
  shiftedDays: number
}

export async function seedDatabase(data: DemoData, options: SeedOptions = {}): Promise<SeedResult> {
  const { reset = false, shift = true, now = new Date(), password = DEMO_PASSWORD } = options

  const problems = [...findDuplicateIds(data), ...findBrokenReferences(data)]
  if (problems.length > 0) {
    throw new SeedError(`Demo ma'lumotlarda yaxlitlik xatolari:\n  - ${problems.slice(0, 20).join("\n  - ")}`)
  }

  const anchor = shift ? findAnchor(data) : null
  const offsetMs = anchor ? now.getTime() - anchor.getTime() : 0
  const source = offsetMs !== 0 ? shiftDates(data, offsetMs) : data

  const batches: { name: string; model: AnyModel; docs: RawDoc[] }[] = []
  for (const name of COLLECTION_NAMES) {
    const model = COLLECTION_MODELS[name]
    const docs = await Promise.all(source.collections[name].map((raw) => prepare(model, raw, name)))
    batches.push({ name, model, docs })
  }
  const users = batches.find((batch) => batch.name === "users")!
  await Promise.all(users.docs.map(async (doc) => (doc.passwordHash = await hashPassword(password))))
  const settingsDocs: RawDoc[] = []
  for (const raw of source.settings) {
    const model = (SETTINGS_MODELS as Record<string, AnyModel>)[String(raw._id)]
    if (!model) throw new SeedError(`${SETTINGS}: noma'lum hujjat "${String(raw._id)}"`)
    settingsDocs.push(await prepare(model, raw, SETTINGS))
  }
  batches.push({ name: SETTINGS, model: SETTINGS_MODELS.staff_access, docs: settingsDocs })

  const nonEmpty: string[] = []
  for (const batch of batches) {
    if ((await batch.model.collection.countDocuments({}, { limit: 1 })) > 0) nonEmpty.push(batch.name)
  }
  if (nonEmpty.length > 0 && !reset) throw new SeedNotEmptyError(nonEmpty)

  // Indekslar tranzaksiyadan tashqarida yaratiladi (unique email, server nomi va h.k. ham tekshiriladi).
  await createAllIndexes()

  const session = await mongoose.startSession()
  try {
    await session.withTransaction(async () => {
      for (const batch of batches) {
        await batch.model.collection.deleteMany({}, { session })
        if (batch.docs.length > 0) await batch.model.collection.insertMany(batch.docs, { session })
      }
      // Eski sessiyalar va login hisoblagichlari ham ketadi — hamma qaytadan kiradi.
      for (const model of RUNTIME_MODELS) await model.collection.deleteMany({}, { session })
    })
  } finally {
    await session.endSession()
  }

  return {
    counts: Object.fromEntries(batches.map((batch) => [batch.name, batch.docs.length])),
    shiftedDays: Math.round(offsetMs / DAY_MS),
  }
}

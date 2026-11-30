/** VPS / server. Faqat IT xodimi ko'radi. Markazlar soni (`centerCount`) saqlanmaydi — hisoblanadi. */
import { isIP } from "node:net"

import { model, Schema, type Types } from "mongoose"

import { collectionOptions, integer, optionalText, percent, requiredText } from "../../db/schema-helpers.ts"
import { SERVER_STATUSES, type ServerStatus } from "./constants.ts"

export interface ServerRecord {
  _id: Types.ObjectId
  name: string
  provider: string
  location: string
  ipAddress: string
  os: string
  specs: { cpuCores: number; ramGb: number; diskGb: number }
  status: ServerStatus
  /** Resurs yuklamasi, foizda (0–100). */
  usage: { cpu: number; ram: number; disk: number }
  uptimeSeconds: number
  lastCheckedAt: Date
  /** Holat oxirgi marta o'zgargan vaqt (monitoring yozadi). Bildirishnoma ID'si shundan — har tekshiruvda o'zgarmaydi. */
  statusChangedAt?: Date
  /** Metrika agenti kalitining SHA-256 xeshi (kalitning o'zi saqlanmaydi). Bor bo'lsa — metrikalar haqiqiy. */
  agentKeyHash?: string | null
  notes: string | null
  createdAt: Date
  updatedAt: Date
}

const serverSchema = new Schema<ServerRecord>(
  {
    name: requiredText(64),
    provider: requiredText(64),
    location: requiredText(64),
    ipAddress: {
      type: String,
      required: true,
      trim: true,
      validate: { validator: (value: string) => isIP(value) !== 0, message: "IP manzil noto'g'ri" },
    },
    os: requiredText(64),
    specs: {
      cpuCores: { type: Number, required: true, min: 1, validate: integer },
      ramGb: { type: Number, required: true, min: 0 },
      diskGb: { type: Number, required: true, min: 0 },
    },
    status: { type: String, enum: SERVER_STATUSES, required: true },
    usage: { cpu: percent, ram: percent, disk: percent },
    uptimeSeconds: { type: Number, required: true, min: 0, validate: integer },
    lastCheckedAt: { type: Date, required: true },
    statusChangedAt: { type: Date },
    agentKeyHash: { type: String, select: false },
    notes: optionalText(2000),
  },
  collectionOptions("servers")
)

serverSchema.index({ name: 1 }, { unique: true })
serverSchema.index({ status: 1 })
serverSchema.index({ provider: 1 })
serverSchema.index({ agentKeyHash: 1 }, { unique: true, partialFilterExpression: { agentKeyHash: { $type: "string" } } })

export const Server = model<ServerRecord>("Server", serverSchema)

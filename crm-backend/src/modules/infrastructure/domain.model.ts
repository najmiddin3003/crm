/**
 * Domen va SSL muddatlari. SSL holati (`valid`/`expiring`/`expired`) saqlanmaydi —
 * `ssl.expiresAt` dan hisoblanadi.
 */
import { model, Schema, type Types } from "mongoose"

import { collectionOptions, requiredText } from "../../db/schema-helpers.ts"
import { DNS_STATUSES, type DnsStatus } from "./constants.ts"

export interface DomainRecord {
  _id: Types.ObjectId
  name: string
  centerId: Types.ObjectId | null
  registrar: string
  registeredAt: Date
  expiresAt: Date
  autoRenew: boolean
  dnsStatus: DnsStatus
  /** DNS holati oxirgi marta o'zgargan vaqt (monitoring yozadi). */
  dnsChangedAt?: Date
  ssl: { issuer: string; expiresAt: Date }
  createdAt: Date
  updatedAt: Date
}

const domainSchema = new Schema<DomainRecord>(
  {
    name: { type: String, required: true, trim: true, lowercase: true, maxlength: 253 },
    centerId: { type: Schema.Types.ObjectId, ref: "Center", default: null },
    registrar: requiredText(64),
    registeredAt: { type: Date, required: true },
    expiresAt: { type: Date, required: true },
    autoRenew: { type: Boolean, required: true, default: false },
    dnsStatus: { type: String, enum: DNS_STATUSES, required: true, default: "pending" },
    dnsChangedAt: { type: Date },
    ssl: {
      issuer: requiredText(120),
      expiresAt: { type: Date, required: true },
    },
  },
  collectionOptions("domains")
)

domainSchema.index({ name: 1 }, { unique: true })
domainSchema.index({ centerId: 1 })
domainSchema.index({ expiresAt: 1 })
domainSchema.index({ "ssl.expiresAt": 1 })

export const Domain = model<DomainRecord>("Domain", domainSchema)

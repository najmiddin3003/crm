/**
 * O'quv markazi. Ichki CRM ma'lumotlari (o'quvchilar, guruhlar, to'lovlar) bu yerda YO'Q.
 * Markaz o'chirilmaydi — faqat noaktiv qilinadi (sabab bilan).
 * Nomlar (menejer, server) saqlanmaydi — javobda "populate" qilinadi.
 */
import { model, Schema, type Types } from "mongoose"

import { collectionOptions, integer, optionalText, requiredText } from "../../db/schema-helpers.ts"
import { CENTER_STATUSES, CRM_STATUSES, type CenterStatus, type CrmStatus } from "./constants.ts"

export interface CenterRecord {
  _id: Types.ObjectId
  name: string
  city: string
  website: string | null
  status: CenterStatus
  /** Noaktiv qilinganda yozilgan sabab (aktiv bo'lsa — null). */
  statusReason: string | null
  service: { startDate: Date; endDate: Date }
  connectedAt: Date
  contact: { fullName: string; phone: string; email: string | null }
  managerId: Types.ObjectId
  notes: string | null
  leadId: Types.ObjectId | null
  technical: {
    /** CRM manzili (masalan, crm.markaz.test). Domen holati `domains` kolleksiyasidan olinadi. */
    domain: string | null
    serverId: Types.ObjectId | null
    crmVersion: string | null
    crmStatus: CrmStatus
    responseTimeMs: number | null
    lastCheckedAt: Date | null
    /** CRM holati oxirgi marta o'zgargan vaqt (monitoring yozadi). */
    statusChangedAt?: Date
  }
  createdAt: Date
  updatedAt: Date
}

const centerSchema = new Schema<CenterRecord>(
  {
    name: requiredText(120),
    city: requiredText(80),
    website: optionalText(200),
    status: { type: String, enum: CENTER_STATUSES, required: true, default: "active" },
    statusReason: optionalText(500),
    service: {
      startDate: { type: Date, required: true },
      endDate: { type: Date, required: true },
    },
    connectedAt: { type: Date, required: true },
    contact: {
      fullName: requiredText(120),
      phone: requiredText(32),
      email: { ...optionalText(254), lowercase: true },
    },
    managerId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    notes: optionalText(2000),
    leadId: { type: Schema.Types.ObjectId, ref: "Lead", default: null },
    technical: {
      domain: { ...optionalText(253), lowercase: true },
      serverId: { type: Schema.Types.ObjectId, ref: "Server", default: null },
      crmVersion: optionalText(40),
      crmStatus: { type: String, enum: CRM_STATUSES, required: true, default: "pending" },
      responseTimeMs: { type: Number, default: null, min: 0, validate: integer },
      lastCheckedAt: { type: Date, default: null },
      statusChangedAt: { type: Date },
    },
  },
  collectionOptions("centers")
)

centerSchema.index({ managerId: 1, status: 1 })
centerSchema.index({ status: 1, "service.endDate": 1 })
centerSchema.index({ "technical.serverId": 1 })
centerSchema.index({ "technical.crmStatus": 1 })
centerSchema.index({ name: 1 })
centerSchema.index({ city: 1 })
centerSchema.index({ connectedAt: -1 })

export const Center = model<CenterRecord>("Center", centerSchema)

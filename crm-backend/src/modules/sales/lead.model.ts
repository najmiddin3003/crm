/** Lid — potensial mijoz (hali ulanmagan o'quv markazi). "Sotildi" bo'lgach markazga aylanadi. */
import { model, Schema, type Types } from "mongoose"

import { collectionOptions, integer, optionalText, requiredText } from "../../db/schema-helpers.ts"
import { LEAD_SOURCES, LEAD_STAGES, type LeadSource, type LeadStage } from "./constants.ts"

export interface LeadNextAction {
  text: string
  dueAt: Date
}

export interface LeadRecord {
  _id: Types.ObjectId
  centerName: string
  contactName: string
  phone: string
  city: string
  source: LeadSource
  stage: LeadStage
  stageChangedAt: Date
  managerId: Types.ObjectId
  /** Kelishilgan summa (so'm). */
  dealAmount: number | null
  nextAction: LeadNextAction | null
  lostReason: string | null
  convertedCenterId: Types.ObjectId | null
  notes: string | null
  createdAt: Date
  updatedAt: Date
}

const nextActionSchema = new Schema<LeadNextAction>(
  {
    text: requiredText(300),
    dueAt: { type: Date, required: true },
  },
  { _id: false, versionKey: false }
)

const leadSchema = new Schema<LeadRecord>(
  {
    centerName: requiredText(120),
    contactName: requiredText(120),
    phone: requiredText(32),
    city: requiredText(80),
    source: { type: String, enum: LEAD_SOURCES, required: true },
    stage: { type: String, enum: LEAD_STAGES, required: true, default: "new" },
    stageChangedAt: { type: Date, required: true },
    managerId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    dealAmount: { type: Number, default: null, min: 0, validate: integer },
    nextAction: { type: nextActionSchema, default: null },
    lostReason: optionalText(300),
    convertedCenterId: { type: Schema.Types.ObjectId, ref: "Center", default: null },
    notes: optionalText(2000),
  },
  collectionOptions("leads")
)

leadSchema.index({ managerId: 1, stage: 1 })
leadSchema.index({ stage: 1, stageChangedAt: -1 })
leadSchema.index({ "nextAction.dueAt": 1 })
leadSchema.index({ convertedCenterId: 1 })

export const Lead = model<LeadRecord>("Lead", leadSchema)

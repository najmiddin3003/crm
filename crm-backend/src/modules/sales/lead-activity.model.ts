/** Lid bo'yicha faoliyat: qo'ng'iroq, uchrashuv, demo, izoh, bosqich o'zgarishi. */
import { model, Schema, type Types } from "mongoose"

import { collectionOptions, requiredText } from "../../db/schema-helpers.ts"
import { LEAD_ACTIVITY_TYPES, type LeadActivityType } from "./constants.ts"

export interface LeadActivityRecord {
  _id: Types.ObjectId
  leadId: Types.ObjectId
  type: LeadActivityType
  text: string
  authorId: Types.ObjectId
  createdAt: Date
  updatedAt: Date
}

const leadActivitySchema = new Schema<LeadActivityRecord>(
  {
    leadId: { type: Schema.Types.ObjectId, ref: "Lead", required: true },
    type: { type: String, enum: LEAD_ACTIVITY_TYPES, required: true },
    text: requiredText(2000),
    authorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  collectionOptions("lead_activities")
)

leadActivitySchema.index({ leadId: 1, createdAt: -1 })

export const LeadActivity = model<LeadActivityRecord>("LeadActivity", leadActivitySchema)

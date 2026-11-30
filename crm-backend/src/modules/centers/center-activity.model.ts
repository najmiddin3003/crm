/** Markaz faoliyat tarixi. `technical` yozuvlar faqat texnik ruxsat bilan ko'rinadi. */
import { model, Schema, type Types } from "mongoose"

import { collectionOptions } from "../../db/schema-helpers.ts"
import {
  CENTER_ACTIVITY_CATEGORIES,
  CENTER_ACTIVITY_KINDS,
  type CenterActivityCategory,
  type CenterActivityKind,
} from "./constants.ts"

export interface CenterActivityRecord {
  _id: Types.ObjectId
  centerId: Types.ObjectId
  kind: CenterActivityKind
  category: CenterActivityCategory
  /** Panel lug'atidagi shablonga qo'yiladigan qiymatlar, masalan { from: "...", to: "..." }. */
  params: Record<string, string>
  actorId: Types.ObjectId
  createdAt: Date
  updatedAt: Date
}

const centerActivitySchema = new Schema<CenterActivityRecord>(
  {
    centerId: { type: Schema.Types.ObjectId, ref: "Center", required: true },
    kind: { type: String, enum: CENTER_ACTIVITY_KINDS, required: true },
    category: { type: String, enum: CENTER_ACTIVITY_CATEGORIES, required: true },
    params: { type: Schema.Types.Mixed, default: () => ({}) },
    actorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  collectionOptions("center_activities")
)

centerActivitySchema.index({ centerId: 1, createdAt: -1 })

export const CenterActivity = model<CenterActivityRecord>("CenterActivity", centerActivitySchema)

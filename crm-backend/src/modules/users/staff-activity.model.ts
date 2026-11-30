/** Xodimlar bo'yicha o'zgarishlar tarixi: kim, kimni, nima qildi. */
import { model, Schema, type Types } from "mongoose"

import { collectionOptions } from "../../db/schema-helpers.ts"
import { STAFF_ACTIVITY_KINDS, type StaffActivityKind } from "./constants.ts"

export interface StaffActivityRecord {
  _id: Types.ObjectId
  kind: StaffActivityKind
  actorId: Types.ObjectId
  targetId: Types.ObjectId
  /** Masalan: { from: "sales", to: "it" } yoki { reason: "..." }. */
  params: Record<string, string>
  createdAt: Date
  updatedAt: Date
}

const staffActivitySchema = new Schema<StaffActivityRecord>(
  {
    kind: { type: String, enum: STAFF_ACTIVITY_KINDS, required: true },
    actorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    targetId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    params: { type: Schema.Types.Mixed, default: () => ({}) },
  },
  collectionOptions("staff_activities")
)

staffActivitySchema.index({ createdAt: -1 })
staffActivitySchema.index({ targetId: 1, createdAt: -1 })

export const StaffActivity = model<StaffActivityRecord>("StaffActivity", staffActivitySchema)

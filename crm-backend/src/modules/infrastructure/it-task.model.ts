/** IT vazifasi. Lid "sotildi" bo'lganda yoki yangi markaz qo'shilganda "setup" vazifasi yaratiladi. */
import { model, Schema, type Types } from "mongoose"

import { collectionOptions, requiredText } from "../../db/schema-helpers.ts"
import { TASK_STATUSES, TASK_TYPES, type TaskStatus, type TaskType } from "./constants.ts"

export interface ItTaskRecord {
  _id: Types.ObjectId
  type: TaskType
  title: string
  centerId: Types.ObjectId | null
  status: TaskStatus
  dueDate: Date | null
  createdAt: Date
  updatedAt: Date
}

const itTaskSchema = new Schema<ItTaskRecord>(
  {
    type: { type: String, enum: TASK_TYPES, required: true },
    title: requiredText(200),
    centerId: { type: Schema.Types.ObjectId, ref: "Center", default: null },
    status: { type: String, enum: TASK_STATUSES, required: true, default: "todo" },
    dueDate: { type: Date, default: null },
  },
  collectionOptions("it_tasks")
)

itTaskSchema.index({ status: 1, dueDate: 1 })
itTaskSchema.index({ centerId: 1 })
itTaskSchema.index({ type: 1 })

export const ItTask = model<ItTaskRecord>("ItTask", itTaskSchema)

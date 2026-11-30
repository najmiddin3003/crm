/**
 * Panel xodimi (o'quv markazi xodimi EMAS). Xodim o'chirilmaydi — faqat bloklanadi.
 * `lastLoginAt: null` — "taklif yuborilgan" (hali kirmagan).
 */
import { model, Schema, type Types } from "mongoose"

import { ROLES, type Role } from "../../config/rbac.ts"
import { collectionOptions, optionalText, requiredText } from "../../db/schema-helpers.ts"

export interface UserRecord {
  _id: Types.ObjectId
  fullName: string
  email: string
  phone: string
  role: Role
  isActive: boolean
  lastLoginAt: Date | null
  blockedReason: string | null
  blockedAt: Date | null
  createdAt: Date
  updatedAt: Date
}

const userSchema = new Schema<UserRecord>(
  {
    fullName: requiredText(120),
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 254,
      match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    },
    phone: requiredText(32),
    role: { type: String, enum: ROLES, required: true },
    isActive: { type: Boolean, required: true, default: true },
    lastLoginAt: { type: Date, default: null },
    blockedReason: optionalText(500),
    blockedAt: { type: Date, default: null },
  },
  collectionOptions("users")
)

userSchema.index({ email: 1 }, { unique: true })
userSchema.index({ role: 1, isActive: 1 })

export const User = model<UserRecord>("User", userSchema)

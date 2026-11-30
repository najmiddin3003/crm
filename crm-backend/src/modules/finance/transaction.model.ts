/**
 * G'azna yozuvi (kirim yoki chiqim). Summalar so'mda, butun son.
 * O'chirilmaydi — sabab bilan bekor qilinadi; hisobot va qoldiqqa faqat `active` kiradi.
 */
import { model, Schema, type Types } from "mongoose"

import { collectionOptions, integer, optionalText, requiredText } from "../../db/schema-helpers.ts"
import {
  isCategoryOfType,
  PAYMENT_METHODS,
  TRANSACTION_CATEGORIES,
  TRANSACTION_STATUSES,
  TRANSACTION_TYPES,
  type PaymentMethod,
  type TransactionCategory,
  type TransactionStatus,
  type TransactionType,
} from "./constants.ts"

export interface TransactionRecord {
  _id: Types.ObjectId
  type: TransactionType
  category: TransactionCategory
  amount: number
  date: Date
  description: string
  method: PaymentMethod
  centerId: Types.ObjectId | null
  createdById: Types.ObjectId
  status: TransactionStatus
  cancelReason: string | null
  cancelledAt: Date | null
  cancelledById: Types.ObjectId | null
  createdAt: Date
  updatedAt: Date
}

const transactionSchema = new Schema<TransactionRecord>(
  {
    type: { type: String, enum: TRANSACTION_TYPES, required: true },
    category: {
      type: String,
      enum: TRANSACTION_CATEGORIES,
      required: true,
      validate: {
        // Hujjat saqlanganda: toifa turiga mos bo'lsin (kirim — subscription..., chiqim — servers...).
        validator(this: unknown, value: string) {
          const type = (this as { type?: unknown } | null)?.type
          return typeof type !== "string" || isCategoryOfType(type as TransactionType, value)
        },
        message: "Toifa kirim/chiqim turiga mos emas",
      },
    },
    amount: { type: Number, required: true, min: 1, validate: integer },
    date: { type: Date, required: true },
    description: requiredText(500),
    method: { type: String, enum: PAYMENT_METHODS, required: true },
    centerId: { type: Schema.Types.ObjectId, ref: "Center", default: null },
    createdById: { type: Schema.Types.ObjectId, ref: "User", required: true },
    status: { type: String, enum: TRANSACTION_STATUSES, required: true, default: "active" },
    cancelReason: optionalText(500),
    cancelledAt: { type: Date, default: null },
    cancelledById: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  collectionOptions("transactions")
)

transactionSchema.index({ status: 1, date: -1 })
transactionSchema.index({ type: 1, category: 1, date: -1 })
transactionSchema.index({ centerId: 1 })

export const Transaction = model<TransactionRecord>("Transaction", transactionSchema)

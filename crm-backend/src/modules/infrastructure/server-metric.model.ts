/**
 * Agent yuborgan metrikalar (CPU / RAM / Disk, foizda). 8 kundan keyin o'zi o'chadi —
 * monitoring grafigi ko'pi bilan 7 kunni ko'rsatadi.
 */
import { model, Schema, type Types } from "mongoose"

import { collectionOptions, percent } from "../../db/schema-helpers.ts"

export const METRIC_TTL_DAYS = 8

export interface ServerMetricRecord {
  _id: Types.ObjectId
  serverId: Types.ObjectId
  timestamp: Date
  cpu: number
  ram: number
  disk: number
}

const serverMetricSchema = new Schema<ServerMetricRecord>(
  {
    serverId: { type: Schema.Types.ObjectId, ref: "Server", required: true },
    timestamp: { type: Date, required: true },
    cpu: percent,
    ram: percent,
    disk: percent,
  },
  collectionOptions("server_metrics", false)
)

serverMetricSchema.index({ serverId: 1, timestamp: 1 })
serverMetricSchema.index({ timestamp: 1 }, { expireAfterSeconds: METRIC_TTL_DAYS * 24 * 60 * 60 })

export const ServerMetric = model<ServerMetricRecord>("ServerMetric", serverMetricSchema)

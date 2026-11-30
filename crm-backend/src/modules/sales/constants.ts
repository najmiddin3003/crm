/** Sotuv — panel tiplari bilan bir xil (crm-sotuv-paneli/src/modules/sales/types.ts). */

/** Voronka tartibida. */
export const LEAD_STAGES = ["new", "contacted", "demo", "negotiation", "won", "lost"] as const
export type LeadStage = (typeof LEAD_STAGES)[number]

/** Yopilmagan (jarayondagi) bosqichlar. */
export const OPEN_LEAD_STAGES = ["new", "contacted", "demo", "negotiation"] as const satisfies readonly LeadStage[]

export const LEAD_SOURCES = ["telegram", "instagram", "website", "referral", "call", "event"] as const
export type LeadSource = (typeof LEAD_SOURCES)[number]

export const LEAD_ACTIVITY_TYPES = ["call", "meeting", "demo", "note", "stage_change"] as const
export type LeadActivityType = (typeof LEAD_ACTIVITY_TYPES)[number]

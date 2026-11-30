/**
 * Sotuv — lidlar va ular bo'yicha faoliyat (docs/API.md → "Sotuv"). Panelning demo rejimi bilan
 * bir xil ishlaydi (crm-sotuv-paneli/src/modules/sales/api/sales.mock.ts).
 *
 * Ko'rinish doirasi: `leads:view:all` (direktor) — hammasi, `leads:view:own` — faqat `managerId = o'zi`;
 * doiradan tashqaridagi lid — 404. O'zgartirish faqat o'z lidiga (`leads:manage:own`): direktor lidni
 * ko'radi, lekin o'zgartira olmaydi — 403.
 *
 * "Sotildi" — faqat `convertLead`: bitta tranzaksiyada markaz, uning tarixi, IT'ga sozlash vazifasi
 * yaratiladi va lid yopiladi. Bir lid ikki marta markazga aylanmaydi (409).
 */
import type { ClientSession, Types } from "mongoose"

import { withTransaction } from "../../db/transaction.ts"
import { AppError } from "../../http/errors.ts"
import { pageWindow, type Paginated } from "../../http/list-query.ts"
import { parseOrThrow } from "../../http/validate.ts"
import { startOfTashkentDay, tashkentMonthRange } from "../../lib/datetime.ts"
import { searchRegex, uzCollator } from "../../lib/text.ts"
import { createCenterSchema } from "../centers/center.schemas.ts"
import { insertCenter } from "../centers/center.service.ts"
import { can, toCenterView, type CenterView, type Viewer } from "../centers/center.view.ts"
import { User } from "../users/user.model.ts"
import { LEAD_STAGES, OPEN_LEAD_STAGES, type LeadActivityType, type LeadStage } from "./constants.ts"
import { LeadActivity, type LeadActivityRecord } from "./lead-activity.model.ts"
import { Lead, type LeadRecord } from "./lead.model.ts"
import type { ConvertLeadInput, CreateLeadInput, LeadListQuery, UpdateLeadInput } from "./sales.schemas.ts"

type Filter = Record<string, unknown>

export type LeadView = LeadRecord & { managerName: string }
export type LeadActivityView = LeadActivityRecord & { authorName: string }

const OPEN = [...OPEN_LEAD_STAGES] as LeadStage[]

// --- Ko'rinish doirasi ---

function scopeFilter(viewer: Viewer): Filter {
  if (can(viewer, "leads:view:all")) return {}
  if (can(viewer, "leads:view:own")) return { managerId: viewer.user._id }
  throw new AppError("forbidden")
}

async function findVisible(viewer: Viewer, id: Types.ObjectId, session?: ClientSession): Promise<LeadRecord> {
  const lead = await Lead.findOne({ _id: id, ...scopeFilter(viewer) })
    .session(session ?? null)
    .lean()
  if (!lead) throw new AppError("not_found")
  return lead
}

/** O'zgartirish faqat o'z lidiga. */
async function findOwn(viewer: Viewer, id: Types.ObjectId, session?: ClientSession): Promise<LeadRecord> {
  if (!can(viewer, "leads:manage:own")) throw new AppError("forbidden")
  const lead = await findVisible(viewer, id, session)
  if (!lead.managerId.equals(viewer.user._id)) throw new AppError("forbidden")
  return lead
}

async function userNames(ids: Types.ObjectId[]): Promise<Map<string, string>> {
  const unique = [...new Set(ids.map((id) => id.toHexString()))]
  if (unique.length === 0) return new Map()
  const users = await User.find({ _id: { $in: unique } }, { fullName: 1 }).lean()
  return new Map(users.map((user) => [user._id.toHexString(), user.fullName]))
}

async function toLeadViews(records: LeadRecord[]): Promise<LeadView[]> {
  const names = await userNames(records.map((record) => record.managerId))
  return records.map((record) => ({ ...record, managerName: names.get(record.managerId.toHexString()) ?? "" }))
}

async function toLeadView(record: LeadRecord): Promise<LeadView> {
  const [view] = await toLeadViews([record])
  return view!
}

async function addActivityRecord(
  session: ClientSession,
  leadId: Types.ObjectId,
  authorId: Types.ObjectId,
  type: LeadActivityType,
  text: string
) {
  const [record] = await LeadActivity.create([{ leadId, type, text, authorId }], { session })
  return record!
}

// --- O'qish ---

const SORT_PATHS = {
  stageChangedAt: "stageChangedAt",
  createdAt: "createdAt",
  centerName: "centerName",
  dealAmount: "dealAmount",
  nextActionDueAt: "nextAction.dueAt",
} as const

export async function listLeads(viewer: Viewer, query: LeadListQuery): Promise<Paginated<LeadView>> {
  const filter: Filter = { ...scopeFilter(viewer) }
  if (query.stage) filter.stage = query.stage
  if (query.source) filter.source = query.source
  // Menejer filtri ko'rinish doirasi ichida: sotuv menejeri boshqasini so'rasa — bo'sh ro'yxat.
  if (query.managerId) {
    const own = filter.managerId as Types.ObjectId | undefined
    if (own && !own.equals(query.managerId)) filter._id = { $in: [] }
    else filter.managerId = query.managerId
  }
  if (query.nextActionBefore) {
    // "Bugungi ishlar": faqat jarayondagi, keyingi qadami shu vaqtgacha bo'lgan lidlar.
    if (!query.stage) filter.stage = { $in: OPEN }
    else if (!OPEN.includes(query.stage)) filter._id = { $in: [] }
    filter["nextAction.dueAt"] = { $lte: query.nextActionBefore }
  }
  if (query.search) {
    const regex = searchRegex(query.search)
    filter.$or = [{ centerName: regex }, { contactName: regex }, { phone: regex }, { city: regex }]
  }

  const sortBy = query.sortBy ?? "stageChangedAt"
  const ascByDefault = sortBy === "centerName" || sortBy === "nextActionDueAt"
  const order = query.sortOrder ?? (ascByDefault ? "asc" : "desc")
  const total = await Lead.countDocuments(filter)
  const window = pageWindow(total, query.page, query.pageSize)

  let records: LeadRecord[]
  if (sortBy === "centerName") {
    // O'zbek alifbosi bo'yicha (MongoDB'da "uz" saralash yo'q) — kalitlar ilovada saralanadi.
    const keys = await Lead.find(filter, { centerName: 1 }).sort({ _id: 1 }).lean()
    const direction = order === "asc" ? 1 : -1
    keys.sort((a, b) => uzCollator.compare(a.centerName, b.centerName) * direction)
    const ids = keys.slice(window.skip, window.skip + query.pageSize).map((key) => key._id)
    const byId = new Map((await Lead.find({ _id: { $in: ids } }).lean()).map((lead) => [lead._id.toHexString(), lead]))
    records = ids.map((id) => byId.get(id.toHexString())!).filter(Boolean)
  } else {
    // Qiymati yo'qlar (summa, keyingi qadam) — har doim oxirida, panel demo rejimidagidek.
    const path = SORT_PATHS[sortBy]
    records = await Lead.aggregate<LeadRecord>([
      { $match: filter },
      { $addFields: { sortMissing: { $cond: [{ $eq: [{ $ifNull: [`$${path}`, null] }, null] }, 1, 0] } } },
      { $sort: { sortMissing: 1, [path]: order === "asc" ? 1 : -1, _id: 1 } },
      { $skip: window.skip },
      { $limit: query.pageSize },
      { $project: { sortMissing: 0 } },
    ])
  }

  return {
    items: await toLeadViews(records),
    total,
    page: window.page,
    pageSize: query.pageSize,
    totalPages: window.totalPages,
  }
}

export async function getLead(viewer: Viewer, id: Types.ObjectId): Promise<LeadView> {
  return toLeadView(await findVisible(viewer, id))
}

interface LeadTotals {
  open: number
  pipelineValue: number
  won: number
  lost: number
  wonThisMonth: number
  wonAmountThisMonth: number
  overdueActions: number
}

const conversionRate = (won: number, lost: number) => (won + lost ? Math.round((won / (won + lost)) * 1000) / 10 : 0)

/** Bir guruh lidlar bo'yicha ko'rsatkichlar (`$group` bosqichi uchun maydonlar). */
function totalsFields(now: Date) {
  const month = tashkentMonthRange(now)
  const today = startOfTashkentDay(now)
  const isOpen = { $in: ["$stage", OPEN] }
  const isWon = { $eq: ["$stage", "won"] }
  const wonThisMonth = { $and: [isWon, { $gte: ["$stageChangedAt", month.start] }, { $lt: ["$stageChangedAt", month.end] }] }
  const amount = { $ifNull: ["$dealAmount", 0] }
  const sumIf = (condition: unknown, value: unknown = 1) => ({ $sum: { $cond: [condition, value, 0] } })
  return {
    open: sumIf(isOpen),
    pipelineValue: sumIf(isOpen, amount),
    won: sumIf(isWon),
    lost: sumIf({ $eq: ["$stage", "lost"] }),
    wonThisMonth: sumIf(wonThisMonth),
    wonAmountThisMonth: sumIf(wonThisMonth, amount),
    // Kalendar kuni bo'yicha: bugungi qadam hali "muddati o'tgan" emas.
    overdueActions: sumIf({ $and: [isOpen, { $lt: [{ $ifNull: ["$nextAction.dueAt", today] }, today] }] }),
  }
}

export async function getSalesStats(viewer: Viewer, now = new Date()) {
  const scope = scopeFilter(viewer)
  const [stages, [totals]] = await Promise.all([
    Lead.aggregate<{ _id: LeadStage; count: number }>([{ $match: scope }, { $group: { _id: "$stage", count: { $sum: 1 } } }]),
    Lead.aggregate<LeadTotals>([{ $match: scope }, { $group: { _id: null, ...totalsFields(now) } }]),
  ])
  const byStage = Object.fromEntries(LEAD_STAGES.map((stage) => [stage, 0])) as Record<LeadStage, number>
  for (const row of stages) byStage[row._id] = row.count

  return {
    byStage,
    pipelineValue: totals?.pipelineValue ?? 0,
    wonThisMonth: totals?.wonThisMonth ?? 0,
    wonAmountThisMonth: totals?.wonAmountThisMonth ?? 0,
    conversionRate: conversionRate(byStage.won, byStage.lost),
    overdueActions: totals?.overdueActions ?? 0,
  }
}

/** Direktor uchun: har bir sotuv menejeri natijalari, shu oy eng ko'p sotgani birinchi. */
export async function getManagerStats(now = new Date()) {
  const [managers, rows] = await Promise.all([
    User.find({ role: "sales" }, { fullName: 1 }).sort({ _id: 1 }).lean(),
    Lead.aggregate<LeadTotals & { _id: Types.ObjectId }>([{ $group: { _id: "$managerId", ...totalsFields(now) } }]),
  ])
  const byManager = new Map(rows.map((row) => [row._id.toHexString(), row]))
  const items = managers.map((manager) => {
    const row = byManager.get(manager._id.toHexString())
    return {
      managerId: manager._id,
      managerName: manager.fullName,
      openLeads: row?.open ?? 0,
      pipelineValue: row?.pipelineValue ?? 0,
      wonThisMonth: row?.wonThisMonth ?? 0,
      wonAmountThisMonth: row?.wonAmountThisMonth ?? 0,
      conversionRate: conversionRate(row?.won ?? 0, row?.lost ?? 0),
      overdueActions: row?.overdueActions ?? 0,
    }
  })
  const score = (item: (typeof items)[number]) => item.wonAmountThisMonth * 1000 + item.wonThisMonth
  return items.sort((a, b) => score(b) - score(a))
}

export async function listActivities(viewer: Viewer, leadId: Types.ObjectId): Promise<LeadActivityView[]> {
  const lead = await findVisible(viewer, leadId)
  const records = await LeadActivity.find({ leadId: lead._id }).sort({ createdAt: -1, _id: -1 }).lean()
  const names = await userNames(records.map((record) => record.authorId))
  return records.map((record) => ({ ...record, authorName: names.get(record.authorId.toHexString()) ?? "" }))
}

// --- Yozish ---

export async function createLead(viewer: Viewer, input: CreateLeadInput, now = new Date()): Promise<LeadView> {
  const lead = await Lead.create({
    ...input,
    dealAmount: input.dealAmount ?? null,
    nextAction: input.nextAction ?? null,
    notes: input.notes ?? null,
    stage: "new",
    stageChangedAt: now,
    managerId: viewer.user._id,
    lostReason: null,
    convertedCenterId: null,
  })
  return toLeadView(lead.toObject())
}

export async function updateLead(viewer: Viewer, id: Types.ObjectId, input: UpdateLeadInput): Promise<LeadView> {
  await findOwn(viewer, id)
  const changes = Object.fromEntries(Object.entries(input).filter(([, value]) => value !== undefined))
  const updated = await Lead.findByIdAndUpdate(id, { $set: changes }, { returnDocument: "after", runValidators: true }).lean()
  if (!updated) throw new AppError("not_found")
  return toLeadView(updated)
}

export async function moveStage(
  viewer: Viewer,
  id: Types.ObjectId,
  stage: Exclude<LeadStage, "won">,
  lostReason: string | null | undefined,
  now = new Date()
): Promise<LeadView> {
  const reason = lostReason?.trim() || null
  const record = await withTransaction(async (session) => {
    const lead = await findOwn(viewer, id, session)
    // Sotilgan lid yopilgan: markaz allaqachon yaratilgan.
    if (lead.stage === "won") throw new AppError("conflict")
    if (stage === "lost" && !reason) throw new AppError("validation", undefined, { lostReason: "required" })
    if (lead.stage === stage) return lead

    const set: Filter = { stage, stageChangedAt: now, lostReason: stage === "lost" ? reason : null }
    if (stage === "lost") set.nextAction = null
    const updated = await Lead.findOneAndUpdate({ _id: id, stage: lead.stage }, { $set: set }, { returnDocument: "after", session }).lean()
    if (!updated) throw new AppError("conflict")
    // `text` — yangi bosqich kodi (panel i18n orqali ko'rsatadi).
    await addActivityRecord(session, id, viewer.user._id, "stage_change", stage)
    return updated
  })
  return toLeadView(record)
}

export async function convertLead(
  viewer: Viewer,
  id: Types.ObjectId,
  input: ConvertLeadInput,
  now = new Date()
): Promise<{ lead: LeadView; center: CenterView }> {
  if (!can(viewer, "centers:create")) throw new AppError("forbidden")
  const { lead, center } = await withTransaction(async (session) => {
    const lead = await findOwn(viewer, id, session)
    if (lead.stage === "won" || lead.convertedCenterId) throw new AppError("conflict")

    // Markaz ma'lumoti liddan olinadi va markaz qoidalari bilan tekshiriladi.
    const centerInput = parseOrThrow(createCenterSchema, {
      name: lead.centerName,
      city: lead.city,
      website: input.website ?? null,
      contact: { fullName: lead.contactName, phone: lead.phone, email: null },
      service: { startDate: input.service.startDate.toISOString(), endDate: input.service.endDate.toISOString() },
      notes: lead.notes,
    })
    const center = await insertCenter(session, centerInput, viewer.user._id, lead._id, now)

    const set: Filter = {
      stage: "won",
      stageChangedAt: now,
      convertedCenterId: center._id,
      nextAction: null,
      lostReason: null,
    }
    if (input.dealAmount != null) set.dealAmount = input.dealAmount
    // Shart bilan: parallel ikkinchi so'rov lidni ikkinchi marta markazga aylantira olmaydi.
    const updated = await Lead.findOneAndUpdate(
      { _id: id, stage: { $ne: "won" }, convertedCenterId: null },
      { $set: set },
      { returnDocument: "after", session }
    ).lean()
    if (!updated) throw new AppError("conflict")
    await addActivityRecord(session, id, viewer.user._id, "stage_change", "won")
    return { lead: updated, center }
  })
  return { lead: await toLeadView(lead), center: await toCenterView(center.toObject(), viewer) }
}

export async function addActivity(
  viewer: Viewer,
  leadId: Types.ObjectId,
  input: { type: Exclude<LeadActivityType, "stage_change">; text: string }
): Promise<LeadActivityView> {
  const record = await withTransaction(async (session) => {
    await findOwn(viewer, leadId, session)
    const activity = await addActivityRecord(session, leadId, viewer.user._id, input.type, input.text)
    await Lead.updateOne({ _id: leadId }, { $set: { updatedAt: activity.createdAt } }, { session, timestamps: false })
    return activity.toObject()
  })
  const names = await userNames([record.authorId])
  return { ...record, authorName: names.get(record.authorId.toHexString()) ?? "" }
}

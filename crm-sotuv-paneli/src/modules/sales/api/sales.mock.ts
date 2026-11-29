import { insertCenter, toCenter, validateCenterInput } from "@/modules/centers/api/centers.mock"
import { AppError } from "@/services/core/errors"
import type { ID } from "@/services/core/types"
import { can, requireAny, withRequest } from "@/services/mock/context"
import {
  findUserName,
  saveDb,
  type LeadRecord,
  type MockDatabase,
  type UserRecord,
} from "@/services/mock/db"
import { clone, matchesSearch, newObjectId, nowIso, paginate, sortItems } from "@/services/mock/utils"
import { calendarDaysUntil, monthKey } from "@/shared/lib/datetime"

import {
  LEAD_STAGES,
  OPEN_LEAD_STAGES,
  type CreateLeadInput,
  type Lead,
  type LeadActivity,
  type LeadActivityType,
  type LeadStage,
  type UpdateLeadInput,
} from "../types"
import type { SalesService } from "./sales.service"

function canSeeLead(user: UserRecord, lead: LeadRecord): boolean {
  if (can(user, "leads:view:all")) return true
  if (can(user, "leads:view:own")) return lead.managerId === user._id
  return false
}

/** Ko‘rinmaydigan lid uchun 404 (boshqa menejerning lidi borligi ham oshkor bo‘lmaydi). */
function findVisibleLead(db: MockDatabase, user: UserRecord, id: ID): LeadRecord {
  const lead = db.leads.find((l) => l._id === id)
  if (!lead || !canSeeLead(user, lead)) throw new AppError("not_found")
  return lead
}

/** O‘zgartirish faqat o‘z lidiga (direktor faqat ko‘radi). */
function findOwnLead(db: MockDatabase, user: UserRecord, id: ID): LeadRecord {
  requireAny(user, "leads:manage:own")
  const lead = findVisibleLead(db, user, id)
  if (lead.managerId !== user._id) throw new AppError("forbidden")
  return lead
}

function toLead(db: MockDatabase, record: LeadRecord): Lead {
  return clone({ ...record, managerName: findUserName(db, record.managerId) })
}

function addActivity(db: MockDatabase, leadId: ID, authorId: ID, type: LeadActivityType, text: string) {
  const at = nowIso()
  const record = { _id: newObjectId(), leadId, type, text, authorId, createdAt: at, updatedAt: at }
  db.leadActivities.push(record)
  return record
}

function validateLeadInput(input: Partial<CreateLeadInput>, partial: boolean) {
  const errors: Record<string, string> = {}
  for (const key of ["centerName", "contactName", "phone", "city"] as const) {
    const value = input[key]
    if ((value === undefined && !partial) || (value !== undefined && !value.trim())) errors[key] = "required"
  }
  if (input.dealAmount != null && (!Number.isFinite(input.dealAmount) || input.dealAmount < 0)) {
    errors.dealAmount = "invalid"
  }
  if (input.nextAction && Number.isNaN(Date.parse(input.nextAction.dueAt))) errors["nextAction.dueAt"] = "invalid"
  if (Object.keys(errors).length > 0) throw new AppError("validation", undefined, errors)
}

const isOpenStage = (stage: LeadStage) => (OPEN_LEAD_STAGES as readonly LeadStage[]).includes(stage)

export const salesMockService: SalesService = {
  listLeads(params = {}) {
    return withRequest((db, user) => {
      requireAny(user, "leads:view:all", "leads:view:own")
      let rows = db.leads.filter((lead) => canSeeLead(user, lead))
      if (params.stage) rows = rows.filter((l) => l.stage === params.stage)
      if (params.source) rows = rows.filter((l) => l.source === params.source)
      if (params.managerId) rows = rows.filter((l) => l.managerId === params.managerId)
      if (params.nextActionBefore) {
        const before = Date.parse(params.nextActionBefore)
        rows = rows.filter((l) => isOpenStage(l.stage) && !!l.nextAction && Date.parse(l.nextAction.dueAt) <= before)
      }
      rows = rows.filter((l) => matchesSearch(params.search, l.centerName, l.contactName, l.phone, l.city))

      const sortBy = params.sortBy ?? "stageChangedAt"
      const ascByDefault = sortBy === "centerName" || sortBy === "nextActionDueAt"
      rows = sortItems(
        rows,
        (l) => (sortBy === "nextActionDueAt" ? (l.nextAction?.dueAt ?? null) : l[sortBy]),
        params.sortOrder ?? (ascByDefault ? "asc" : "desc")
      )
      const page = paginate(rows, params)
      return { ...page, items: page.items.map((record) => toLead(db, record)) }
    })
  },

  getLead(id) {
    return withRequest((db, user) => {
      requireAny(user, "leads:view:all", "leads:view:own")
      return toLead(db, findVisibleLead(db, user, id))
    })
  },

  getStats() {
    return withRequest((db, user) => {
      requireAny(user, "leads:view:all", "leads:view:own")
      const leads = db.leads.filter((lead) => canSeeLead(user, lead))
      const byStage = Object.fromEntries(LEAD_STAGES.map((stage) => [stage, 0])) as Record<LeadStage, number>
      for (const lead of leads) byStage[lead.stage]++

      const currentMonth = monthKey(new Date())
      const wonThisMonth = leads.filter((l) => l.stage === "won" && monthKey(l.stageChangedAt) === currentMonth)
      const closed = byStage.won + byStage.lost
      const now = new Date()

      return {
        byStage,
        pipelineValue: leads.filter((l) => isOpenStage(l.stage)).reduce((sum, l) => sum + (l.dealAmount ?? 0), 0),
        wonThisMonth: wonThisMonth.length,
        wonAmountThisMonth: wonThisMonth.reduce((sum, l) => sum + (l.dealAmount ?? 0), 0),
        conversionRate: closed ? Math.round((byStage.won / closed) * 1000) / 10 : 0,
        // Kalendar kuni bo‘yicha (bildirishnomalar bilan bir xil): bugungi qadam hali "muddati o‘tgan" emas.
        overdueActions: leads.filter(
          (l) => isOpenStage(l.stage) && l.nextAction && calendarDaysUntil(l.nextAction.dueAt, now) < 0
        ).length,
      }
    })
  },

  getManagerStats() {
    return withRequest((db, user) => {
      requireAny(user, "leads:view:all")
      const currentMonth = monthKey(new Date())
      const now = new Date()
      const managers = db.users.filter((u) => u.role === "sales")
      const items = managers.map((manager) => {
        const leads = db.leads.filter((l) => l.managerId === manager._id)
        const open = leads.filter((l) => isOpenStage(l.stage))
        const won = leads.filter((l) => l.stage === "won")
        const closed = won.length + leads.filter((l) => l.stage === "lost").length
        const wonThisMonth = won.filter((l) => monthKey(l.stageChangedAt) === currentMonth)
        return {
          managerId: manager._id,
          managerName: manager.fullName,
          openLeads: open.length,
          pipelineValue: open.reduce((sum, l) => sum + (l.dealAmount ?? 0), 0),
          wonThisMonth: wonThisMonth.length,
          wonAmountThisMonth: wonThisMonth.reduce((sum, l) => sum + (l.dealAmount ?? 0), 0),
          conversionRate: closed ? Math.round((won.length / closed) * 1000) / 10 : 0,
          overdueActions: open.filter((l) => l.nextAction && calendarDaysUntil(l.nextAction.dueAt, now) < 0).length,
        }
      })
      return sortItems(items, (i) => i.wonAmountThisMonth * 1000 + i.wonThisMonth, "desc")
    })
  },

  createLead(input) {
    return withRequest((db, user) => {
      requireAny(user, "leads:manage:own")
      validateLeadInput(input, false)
      const at = nowIso()
      const record: LeadRecord = {
        _id: newObjectId(),
        centerName: input.centerName.trim(),
        contactName: input.contactName.trim(),
        phone: input.phone.trim(),
        city: input.city.trim(),
        source: input.source,
        stage: "new",
        stageChangedAt: at,
        managerId: user._id,
        dealAmount: input.dealAmount,
        nextAction: input.nextAction,
        lostReason: null,
        convertedCenterId: null,
        notes: input.notes?.trim() || null,
        createdAt: at,
        updatedAt: at,
      }
      db.leads.push(record)
      saveDb()
      return toLead(db, record)
    })
  },

  updateLead(id, input: UpdateLeadInput) {
    return withRequest((db, user) => {
      const lead = findOwnLead(db, user, id)
      validateLeadInput(input, true)
      if (input.centerName !== undefined) lead.centerName = input.centerName.trim()
      if (input.contactName !== undefined) lead.contactName = input.contactName.trim()
      if (input.phone !== undefined) lead.phone = input.phone.trim()
      if (input.city !== undefined) lead.city = input.city.trim()
      if (input.source !== undefined) lead.source = input.source
      if (input.dealAmount !== undefined) lead.dealAmount = input.dealAmount
      if (input.nextAction !== undefined) lead.nextAction = input.nextAction
      if (input.notes !== undefined) lead.notes = input.notes?.trim() || null
      lead.updatedAt = nowIso()
      saveDb()
      return toLead(db, lead)
    })
  },

  moveStage(id, stage, lostReason) {
    return withRequest((db, user) => {
      const lead = findOwnLead(db, user, id)
      if (lead.stage === "won") throw new AppError("conflict")
      if (stage === "lost" && !lostReason?.trim()) {
        throw new AppError("validation", undefined, { lostReason: "required" })
      }
      if (lead.stage !== stage) {
        const at = nowIso()
        lead.stage = stage
        lead.stageChangedAt = at
        lead.updatedAt = at
        lead.lostReason = stage === "lost" ? lostReason!.trim() : null
        if (stage === "lost") lead.nextAction = null
        // stage_change yozuvida `text` — yangi bosqich kodi (UI i18n orqali ko‘rsatadi).
        addActivity(db, lead._id, user._id, "stage_change", stage)
        saveDb()
      }
      return toLead(db, lead)
    })
  },

  convertLead(id, input) {
    return withRequest((db, user) => {
      const lead = findOwnLead(db, user, id)
      requireAny(user, "centers:create")
      if (lead.stage === "won" || lead.convertedCenterId) throw new AppError("conflict")

      const centerInput = {
        name: lead.centerName,
        city: lead.city,
        website: input.website,
        contact: { fullName: lead.contactName, phone: lead.phone, email: null },
        service: input.service,
        notes: lead.notes,
      }
      validateCenterInput(centerInput, false)
      const center = insertCenter(db, user, centerInput, lead._id)

      const at = nowIso()
      lead.stage = "won"
      lead.stageChangedAt = at
      lead.updatedAt = at
      lead.convertedCenterId = center._id
      lead.nextAction = null
      if (input.dealAmount !== null) lead.dealAmount = input.dealAmount
      addActivity(db, lead._id, user._id, "stage_change", "won")
      saveDb()
      return { lead: toLead(db, lead), center: toCenter(db, user, center) }
    })
  },

  listActivities(leadId) {
    return withRequest((db, user) => {
      requireAny(user, "leads:view:all", "leads:view:own")
      const lead = findVisibleLead(db, user, leadId)
      const items: LeadActivity[] = db.leadActivities
        .filter((a) => a.leadId === lead._id)
        .map((a) => ({ ...a, authorName: findUserName(db, a.authorId) }))
      return sortItems(items, (a) => a.createdAt, "desc")
    })
  },

  addActivity(leadId, input) {
    return withRequest((db, user) => {
      const lead = findOwnLead(db, user, leadId)
      if (!input.text.trim()) throw new AppError("validation", undefined, { text: "required" })
      const record = addActivity(db, lead._id, user._id, input.type, input.text.trim())
      lead.updatedAt = record.createdAt
      saveDb()
      return { ...record, authorName: findUserName(db, record.authorId) }
    })
  },
}

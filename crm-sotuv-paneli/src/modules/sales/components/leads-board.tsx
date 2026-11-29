"use client"

import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  pointerWithin,
  rectIntersection,
  TouchSensor,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
  type KeyboardCoordinateGetter,
} from "@dnd-kit/core"
import { TrophyIcon, XCircleIcon } from "lucide-react"
import Link from "next/link"
import { useId, useMemo, useState } from "react"

import { useT } from "@/i18n/client"
import { formatCompactMoney } from "@/shared/lib/number"
import { cn } from "@/shared/lib/utils"

import { LEAD_STAGES, type Lead, type LeadStage } from "../types"
import { DraggableLeadCard, LeadCardOverlay } from "./lead-card"
import { LeadStageBadge } from "./lead-stage-badge"

/**
 * Pastki tashlash zonalari ("Sotildi" / "Rad etildi"): doska keng bo‘lsa, yopilgan ustunlar ekrandan
 * tashqarida qoladi — sudrash vaqtida ular ekran pastida paydo bo‘ladi.
 */
const DOCK_PREFIX = "dock:"
const DOCK_STAGES = ["won", "lost"] as const satisfies readonly LeadStage[]
const isDock = (id: unknown) => String(id).startsWith(DOCK_PREFIX)
/** Droppable ID → bosqich (ustun yoki pastki zona). */
const toStage = (id: unknown) => String(id).replace(DOCK_PREFIX, "") as LeadStage

/**
 * Ko‘rsatkich pastki zonada bo‘lsa — zona (ustun ustida bo‘lsa ham); ustun ichida bo‘lsa — ustun;
 * aks holda (klaviatura) — ustunlar bilan kesishish bo‘yicha.
 */
const collisionDetection: CollisionDetection = (args) => {
  const pointer = pointerWithin(args)
  const dock = pointer.find((collision) => isDock(collision.id))
  if (dock) return [dock]
  if (pointer.length > 0) return pointer
  return rectIntersection({ ...args, droppableContainers: args.droppableContainers.filter((c) => !isDock(c.id)) })
}

/** Klaviatura: ←/→ — to‘g‘ridan-to‘g‘ri qo‘shni ustunga (25px qadam emas). */
const columnCoordinates: KeyboardCoordinateGetter = (event, { context }) => {
  if (event.code !== "ArrowRight" && event.code !== "ArrowLeft") return undefined
  event.preventDefault()
  const { collisionRect, droppableRects, droppableContainers } = context
  if (!collisionRect) return undefined
  const center = collisionRect.left + collisionRect.width / 2
  const columns = droppableContainers
    .getEnabled()
    .filter((container) => !isDock(container.id))
    .map((container) => droppableRects.get(container.id))
    .filter((rect): rect is NonNullable<typeof rect> => !!rect)
    .sort((a, b) => a.left - b.left)
  const target =
    event.code === "ArrowRight"
      ? columns.find((rect) => rect.left > center)
      : [...columns].reverse().find((rect) => rect.left + rect.width < center)
  if (!target) return undefined
  return { x: target.left + target.width / 2 - collisionRect.width / 2, y: target.top + 48 }
}

/** Yopilgan ustunlarda (Sotildi / Rad etildi) doskada faqat oxirgilari — qolgani ro‘yxatda. */
const CLOSED_LIMIT = 6
const isClosed = (stage: LeadStage) => stage === "won" || stage === "lost"

interface LeadsBoardProps {
  leads: Lead[]
  canManage: boolean
  showManager: boolean
  onMove: (lead: Lead, stage: LeadStage) => void
  /** Yopilgan ustunning to‘liq ro‘yxati havolasi. */
  listHref: (stage: LeadStage) => string
}

function BoardColumn({
  stage,
  leads,
  canManage,
  showManager,
  onMove,
  listHref,
}: { stage: LeadStage; leads: Lead[] } & Omit<LeadsBoardProps, "leads">) {
  const t = useT()
  const { setNodeRef, isOver } = useDroppable({ id: stage, disabled: !canManage })
  // Activity: tark etilgan sahifa DOM'da qoladi — sarlavha ID'si takrorlanmasligi uchun.
  const headerId = useId()
  const total = leads.reduce((sum, lead) => sum + (lead.dealAmount ?? 0), 0)
  const visible = isClosed(stage) ? leads.slice(0, CLOSED_LIMIT) : leads
  const hidden = leads.length - visible.length

  return (
    <section
      ref={setNodeRef}
      data-stage={stage}
      aria-labelledby={headerId}
      className={cn(
        "flex min-w-0 flex-[1_0_16rem] flex-col gap-3 rounded-xl border border-transparent bg-muted/50 p-3 transition-colors",
        isOver && "border-primary/50 bg-primary/5"
      )}
    >
      <header id={headerId} className="flex items-center justify-between gap-2 px-1">
        <span className="flex items-center gap-2">
          <LeadStageBadge stage={stage} />
          <span className="text-sm text-muted-foreground tabular-nums">{leads.length}</span>
        </span>
        {total > 0 && <span className="text-xs text-muted-foreground tabular-nums">{formatCompactMoney(total)}</span>}
      </header>
      <div className="flex min-h-24 flex-col gap-2">
        {leads.length === 0 ? (
          <p className="rounded-lg border border-dashed px-3 py-6 text-center text-xs text-muted-foreground">
            {t("sales.board.empty")}
          </p>
        ) : (
          visible.map((lead) => (
            <DraggableLeadCard key={lead._id} lead={lead} canManage={canManage} showManager={showManager} onMove={onMove} />
          ))
        )}
        {hidden > 0 && (
          <Link
            href={listHref(stage)}
            className="rounded-lg px-3 py-2 text-center text-xs font-medium text-primary hover:bg-primary/5 hover:underline focus-visible:outline-2"
          >
            {t("sales.board.closedMore", { count: hidden })}
          </Link>
        )}
      </div>
    </section>
  )
}

const DOCK_STYLE = {
  won: { icon: TrophyIcon, idle: "border-success/40 text-success", over: "border-success bg-success/15" },
  lost: { icon: XCircleIcon, idle: "border-muted-foreground/40 text-muted-foreground", over: "border-foreground/60 bg-muted" },
} as const

function DockZone({ stage }: { stage: (typeof DOCK_STAGES)[number] }) {
  const t = useT()
  const { setNodeRef, isOver } = useDroppable({ id: `${DOCK_PREFIX}${stage}` })
  const style = DOCK_STYLE[stage]
  const Icon = style.icon
  return (
    <div
      ref={setNodeRef}
      data-dock={stage}
      className={cn(
        "flex min-w-0 flex-1 items-center justify-center gap-2 rounded-xl border-2 border-dashed bg-background/95 px-4 py-5 text-sm font-medium shadow-lg backdrop-blur transition-colors",
        style.idle,
        isOver && style.over
      )}
    >
      <Icon className="size-5 shrink-0" aria-hidden />
      <span className="truncate">{t(`enums.leadStage.${stage}`)}</span>
    </div>
  )
}

/** Lidlar voronkasi: ustunlar — bosqichlar. Kartani sudrab bosqichni o‘zgartirish mumkin. */
export function LeadsBoard({ leads, canManage, showManager, onMove, listHref }: LeadsBoardProps) {
  const t = useT()
  const [active, setActive] = useState<Lead | null>(null)
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    // Telefonda — bosib turib sudrash (sahifani aylantirish bilan to‘qnashmasligi uchun).
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: columnCoordinates,
      // Enter — lidni ochish uchun band, shuning uchun olish/qo‘yish faqat Space bilan.
      keyboardCodes: { start: ["Space"], cancel: ["Escape"], end: ["Space"] },
    })
  )

  const byStage = useMemo(() => {
    const groups = Object.fromEntries(LEAD_STAGES.map((stage) => [stage, [] as Lead[]])) as Record<LeadStage, Lead[]>
    for (const lead of leads) groups[lead.stage].push(lead)
    return groups
  }, [leads])

  const name = (data: unknown) => ((data as { lead?: Lead } | undefined)?.lead?.centerName ?? "")
  const stageName = (id: unknown) => t(`enums.leadStage.${toStage(id)}`)

  // Ekran o‘quvchilar uchun o‘zbekcha e’lonlar (standart — inglizcha).
  const announcements: Announcements = {
    onDragStart: ({ active: item }) => t("sales.dnd.picked", { lead: name(item.data.current) }),
    onDragOver: ({ active: item, over }) =>
      over
        ? t("sales.dnd.over", { lead: name(item.data.current), stage: stageName(over.id) })
        : t("sales.dnd.overNone", { lead: name(item.data.current) }),
    onDragEnd: ({ active: item, over }) =>
      over
        ? t("sales.dnd.dropped", { lead: name(item.data.current), stage: stageName(over.id) })
        : t("sales.dnd.cancelled", { lead: name(item.data.current) }),
    onDragCancel: ({ active: item }) => t("sales.dnd.cancelled", { lead: name(item.data.current) }),
  }

  const onDragStart = (event: DragStartEvent) => setActive((event.active.data.current as { lead: Lead }).lead)
  const onDragEnd = (event: DragEndEvent) => {
    setActive(null)
    const lead = (event.active.data.current as { lead: Lead } | undefined)?.lead
    const target = event.over ? toStage(event.over.id) : undefined
    if (lead && target && target !== lead.stage) onMove(lead, target)
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisionDetection}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragCancel={() => setActive(null)}
      accessibility={{ announcements, screenReaderInstructions: { draggable: t("sales.dnd.instructions") } }}
    >
      <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-4 md:-mx-6 md:px-6 lg:-mx-8 lg:px-8">
        {LEAD_STAGES.map((stage) => (
          <BoardColumn
            key={stage}
            stage={stage}
            leads={byStage[stage]}
            canManage={canManage}
            showManager={showManager}
            onMove={onMove}
            listHref={listHref}
          />
        ))}
      </div>
      {active && canManage && (
        <div
          role="presentation"
          className="fixed inset-x-0 bottom-4 z-40 mx-auto flex w-[min(32rem,calc(100%-2rem))] gap-3"
        >
          {DOCK_STAGES.filter((stage) => stage !== active.stage).map((stage) => (
            <DockZone key={stage} stage={stage} />
          ))}
        </div>
      )}
      <DragOverlay dropAnimation={null}>{active ? <LeadCardOverlay lead={active} showManager={showManager} /> : null}</DragOverlay>
    </DndContext>
  )
}

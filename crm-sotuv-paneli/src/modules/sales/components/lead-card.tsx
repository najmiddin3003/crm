"use client"

import { useDraggable } from "@dnd-kit/core"
import { CalendarClockIcon, MoreHorizontalIcon } from "lucide-react"
import { useRouter } from "next/navigation"
import type { KeyboardEvent, SyntheticEvent } from "react"

import { paths } from "@/config/routes"
import { useT } from "@/i18n/client"
import { calendarDaysUntil, formatRelativeDays } from "@/shared/lib/datetime"
import { formatCompactMoney } from "@/shared/lib/number"
import { cn } from "@/shared/lib/utils"
import { Button } from "@/shared/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/dropdown-menu"

import { LEAD_STAGES, type Lead, type LeadStage } from "../types"

interface LeadCardProps {
  lead: Lead
  /** Sudrash va menyu (sotuv menejeri, o‘z lidi). */
  canManage: boolean
  /** Direktor ko‘rinishi — menejer ismi chiqadi. */
  showManager: boolean
  onMove?: (lead: Lead, stage: LeadStage) => void
}

const stop = (event: SyntheticEvent) => event.stopPropagation()

/** Lid haqida qisqacha: kartaning o‘zi — ko‘rinish (sudrash logikasi DraggableLeadCard'da). */
export function LeadCardBody({ lead, showManager }: Pick<LeadCardProps, "lead" | "showManager">) {
  const t = useT()
  const days = lead.nextAction ? calendarDaysUntil(lead.nextAction.dueAt) : null
  const overdue = days !== null && days < 0 && lead.stage !== "won" && lead.stage !== "lost"
  return (
    <div className="space-y-2">
      <div className="min-w-0 pr-7">
        <p className="truncate text-sm font-semibold">{lead.centerName}</p>
        <p className="truncate text-xs text-muted-foreground">
          {lead.contactName} · {lead.city}
        </p>
      </div>
      {(lead.dealAmount !== null || showManager) && (
        <div className="flex items-center justify-between gap-2 text-xs">
          {lead.dealAmount !== null ? <span className="font-medium tabular-nums">{formatCompactMoney(lead.dealAmount)}</span> : <span />}
          {showManager && <span className="truncate text-muted-foreground">{lead.managerName}</span>}
        </div>
      )}
      {lead.nextAction && lead.stage !== "won" && lead.stage !== "lost" && (
        <p className={cn("flex items-center gap-1.5 text-xs", overdue ? "font-medium text-destructive" : "text-muted-foreground")}>
          <CalendarClockIcon className="size-3.5 shrink-0" aria-hidden />
          <span className="truncate">
            {lead.nextAction.text} · {formatRelativeDays(lead.nextAction.dueAt)}
          </span>
        </p>
      )}
      {lead.stage === "lost" && lead.lostReason && (
        <p className="truncate text-xs text-muted-foreground">{lead.lostReason}</p>
      )}
      {!lead.nextAction && lead.stage !== "won" && lead.stage !== "lost" && (
        <p className="text-xs text-muted-foreground/80">{t("sales.card.noAction")}</p>
      )}
    </div>
  )
}

/**
 * Doskadagi lid kartasi:
 * - sichqoncha/barmoq bilan boshqa ustunga sudrash (telefonda — bosib turib);
 * - klaviatura: Space — olish/qo‘yish, ←/→ — ustun, Enter — lidni ochish;
 * - "…" menyusi — sudrashsiz bosqichni o‘zgartirish (har doim ishlaydi).
 */
export function DraggableLeadCard({ lead, canManage, showManager, onMove }: LeadCardProps) {
  const t = useT()
  const router = useRouter()
  const draggable = canManage && lead.stage !== "won"
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: lead._id,
    data: { lead },
    disabled: !draggable,
    attributes: { roleDescription: t("sales.dnd.roleDescription") },
  })

  const open = () => router.push(paths.lead(lead._id))
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    listeners?.onKeyDown?.(event)
    if (event.key === "Enter" && !event.defaultPrevented) open()
  }

  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      onKeyDown={onKeyDown}
      onClick={open}
      aria-label={lead.centerName}
      className={cn(
        "relative cursor-pointer rounded-lg border bg-card p-3 shadow-xs transition-[box-shadow,opacity] outline-none",
        "hover:border-primary/40 focus-visible:ring-[3px] focus-visible:ring-ring/50",
        draggable && "cursor-grab active:cursor-grabbing",
        isDragging && "opacity-40"
      )}
    >
      <LeadCardBody lead={lead} showManager={showManager} />
      {canManage && lead.stage !== "won" && onMove && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon-xs"
              className="absolute top-2 right-2 text-muted-foreground"
              aria-label={`${t("sales.card.actions")}: ${lead.centerName}`}
              onMouseDown={stop}
              onTouchStart={stop}
              onKeyDown={stop}
              onClick={stop}
            >
              <MoreHorizontalIcon />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52" onClick={stop}>
            <DropdownMenuLabel>{t("sales.board.moveTo")}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {LEAD_STAGES.filter((stage) => stage !== lead.stage).map((stage) => (
              <DropdownMenuItem key={stage} onSelect={() => onMove(lead, stage)}>
                {t(`enums.leadStage.${stage}`)}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  )
}

/** Sudralayotgan kartaning "uchib yuruvchi" nusxasi. */
export function LeadCardOverlay({ lead, showManager }: Pick<LeadCardProps, "lead" | "showManager">) {
  return (
    <div className="size-full rotate-2 cursor-grabbing rounded-lg border bg-card p-3 shadow-lg">
      <LeadCardBody lead={lead} showManager={showManager} />
    </div>
  )
}

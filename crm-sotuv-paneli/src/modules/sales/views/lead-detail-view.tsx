"use client"

import {
  ArrowLeftIcon,
  ArrowRightLeftIcon,
  Building2Icon,
  CalendarClockIcon,
  ChevronDownIcon,
  EyeIcon,
  MapPinIcon,
  PencilIcon,
  SearchXIcon,
  TrophyIcon,
  XCircleIcon,
} from "lucide-react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { useState } from "react"

import { paths, ROUTES } from "@/config/routes"
import { useT } from "@/i18n/client"
import { useSession } from "@/modules/auth/components/session-gate"
import { getErrorCode } from "@/services/core/errors"
import { useBreadcrumbLabel } from "@/shared/components/breadcrumb-labels"
import { CopyButton } from "@/shared/components/copy-button"
import { EmptyState } from "@/shared/components/empty-state"
import { ErrorState } from "@/shared/components/error-state"
import { InfoList, InfoRow } from "@/shared/components/info-list"
import { PageHeader } from "@/shared/components/page-header"
import { StatusBadge } from "@/shared/components/status-badge"
import { calendarDaysUntil, formatDate, formatDateTime, formatRelativeDays } from "@/shared/lib/datetime"
import { formatMoney } from "@/shared/lib/number"
import { Alert, AlertDescription, AlertTitle } from "@/shared/ui/alert"
import { Button } from "@/shared/ui/button"
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/shared/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui/dropdown-menu"
import { Skeleton } from "@/shared/ui/skeleton"

import { LeadActivityForm, LeadActivityTimeline } from "../components/lead-activity"
import { LeadStageBadge } from "../components/lead-stage-badge"
import { NextActionDialog, useStageMover } from "../components/stage-dialogs"
import { useLead } from "../hooks/use-sales"
import { OPEN_LEAD_STAGES, type Lead } from "../types"

export function LeadDetailView() {
  const t = useT()
  const { id } = useParams<{ id: string }>()
  const { user, can } = useSession()
  const { data: lead, isPending, isError, error, refetch } = useLead(id)
  const mover = useStageMover()
  const [nextActionOpen, setNextActionOpen] = useState(false)
  useBreadcrumbLabel(id, lead?.centerName)

  if (isPending) return <DetailSkeleton />

  if (isError) {
    return getErrorCode(error) === "not_found" ? (
      <EmptyState
        icon={SearchXIcon}
        title={t("sales.lead.notFoundTitle")}
        description={t("sales.lead.notFoundDescription")}
        className="rounded-xl border"
        action={
          <Button asChild variant="outline">
            <Link href={ROUTES.sales}>
              <ArrowLeftIcon />
              {t("sales.lead.backToList")}
            </Link>
          </Button>
        }
      />
    ) : (
      <ErrorState error={error} onRetry={() => void refetch()} className="rounded-xl border" />
    )
  }

  // Boshqarish — faqat lidning o‘z menejeri (service ham qayta tekshiradi).
  const canManage = can("leads:manage:own") && lead.managerId === user._id
  const isWon = lead.stage === "won"
  const isOpen = (OPEN_LEAD_STAGES as readonly string[]).includes(lead.stage)
  const moveTargets = OPEN_LEAD_STAGES.filter((stage) => stage !== lead.stage)

  return (
    <div className="space-y-6">
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-3">
            {lead.centerName}
            <LeadStageBadge stage={lead.stage} />
          </span>
        }
        description={
          <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="inline-flex items-center gap-1.5">
              <MapPinIcon className="size-4" aria-hidden />
              {lead.city}
            </span>
            <span>
              {t("sales.lead.fields.source")}: {t(`enums.leadSource.${lead.source}`)}
            </span>
            {!canManage && (
              <span>
                {t("sales.lead.fields.manager")}: {lead.managerName}
              </span>
            )}
          </span>
        }
        actions={
          canManage && !isWon ? (
            <>
              <Button asChild variant="outline">
                <Link href={paths.leadEdit(lead._id)}>
                  <PencilIcon />
                  {t("sales.lead.edit")}
                </Link>
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline">
                    <ArrowRightLeftIcon />
                    {t("sales.lead.changeStage")}
                    <ChevronDownIcon />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-52">
                  {moveTargets.map((stage) => (
                    <DropdownMenuItem key={stage} onSelect={() => mover.request(lead, stage)}>
                      {t(`enums.leadStage.${stage}`)}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
              {lead.stage !== "lost" && (
                <Button
                  variant="outline"
                  className="text-destructive hover:text-destructive"
                  onClick={() => mover.request(lead, "lost")}
                >
                  <XCircleIcon />
                  {t("sales.lead.markLost")}
                </Button>
              )}
              <Button onClick={() => mover.request(lead, "won")}>
                <TrophyIcon />
                {t("sales.lead.markWon")}
              </Button>
            </>
          ) : isWon && lead.convertedCenterId ? (
            <Button asChild>
              <Link href={paths.center(lead.convertedCenterId)}>
                <Building2Icon />
                {t("sales.lead.openCenter")}
              </Link>
            </Button>
          ) : undefined
        }
      />

      {isWon && (
        <Alert>
          <TrophyIcon />
          <AlertTitle>{t("sales.lead.wonNote")}</AlertTitle>
          <AlertDescription>{formatDateTime(lead.stageChangedAt)}</AlertDescription>
        </Alert>
      )}
      {lead.stage === "lost" && lead.lostReason && (
        <Alert>
          <XCircleIcon />
          <AlertTitle>{t("sales.lead.lostNote", { reason: lead.lostReason })}</AlertTitle>
          <AlertDescription>{formatDateTime(lead.stageChangedAt)}</AlertDescription>
        </Alert>
      )}
      {!canManage && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <EyeIcon className="size-4" aria-hidden />
          {t("sales.lead.readOnly")}
        </p>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="min-w-0 space-y-6 lg:order-2">
          {isOpen && (
            <NextActionCard lead={lead} canManage={canManage} onEdit={() => setNextActionOpen(true)} />
          )}
          <Card>
            <CardHeader>
              <CardTitle>{t("sales.lead.sections.info")}</CardTitle>
            </CardHeader>
            <CardContent>
              <InfoList>
                <InfoRow label={t("sales.lead.fields.contact")}>{lead.contactName}</InfoRow>
                <InfoRow label={t("sales.lead.fields.phone")}>
                  <a href={`tel:${lead.phone.replace(/\s/g, "")}`} className="tabular-nums hover:underline">
                    {lead.phone}
                  </a>
                  <CopyButton value={lead.phone} />
                </InfoRow>
                <InfoRow label={t("sales.lead.fields.city")}>{lead.city}</InfoRow>
                <InfoRow label={t("sales.lead.fields.source")}>{t(`enums.leadSource.${lead.source}`)}</InfoRow>
                <InfoRow label={t("sales.lead.fields.amount")}>
                  {lead.dealAmount !== null ? (
                    <span className="tabular-nums">{formatMoney(lead.dealAmount)}</span>
                  ) : (
                    <span className="font-normal text-muted-foreground">{t("sales.lead.fields.notSet")}</span>
                  )}
                </InfoRow>
                <InfoRow label={t("sales.lead.fields.manager")}>{lead.managerName}</InfoRow>
                <InfoRow label={t("sales.lead.fields.created")}>{formatDate(lead.createdAt)}</InfoRow>
                <InfoRow label={t("sales.lead.fields.stageChanged")}>{formatDate(lead.stageChangedAt)}</InfoRow>
              </InfoList>
            </CardContent>
          </Card>
          {lead.notes && (
            <Card>
              <CardHeader>
                <CardTitle>{t("sales.lead.sections.notes")}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-pretty whitespace-pre-line break-words">{lead.notes}</p>
              </CardContent>
            </Card>
          )}
        </div>

        <Card className="min-w-0 lg:order-1 lg:col-span-2">
          <CardHeader>
            <CardTitle>{t("sales.lead.sections.activity")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {canManage && <LeadActivityForm leadId={lead._id} />}
            <LeadActivityTimeline leadId={lead._id} />
          </CardContent>
        </Card>
      </div>

      {canManage && isOpen && (
        <NextActionDialog
          key={`next-${lead.updatedAt}`}
          lead={lead}
          open={nextActionOpen}
          onOpenChange={setNextActionOpen}
        />
      )}
      {mover.dialogs}
    </div>
  )
}

function NextActionCard({ lead, canManage, onEdit }: { lead: Lead; canManage: boolean; onEdit: () => void }) {
  const t = useT()
  const action = lead.nextAction
  const overdue = action ? calendarDaysUntil(action.dueAt) < 0 : false

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("sales.lead.sections.nextAction")}</CardTitle>
        {canManage && (
          <CardAction>
            <Button variant="outline" size="sm" onClick={onEdit}>
              <CalendarClockIcon />
              {action ? t("sales.lead.nextActionEdit") : t("sales.lead.nextActionSet")}
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent>
        {action ? (
          <div className="space-y-2">
            <p className="font-medium text-pretty break-words">{action.text}</p>
            <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              {t("sales.lead.dueAt", { date: formatDate(action.dueAt) })} · {formatRelativeDays(action.dueAt)}
              {overdue && <StatusBadge tone="danger">{t("sales.lead.overdue")}</StatusBadge>}
            </p>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">{t("sales.lead.nextActionEmpty")}</p>
        )}
      </CardContent>
    </Card>
  )
}

function DetailSkeleton() {
  return (
    <div className="space-y-6" aria-busy>
      <div className="space-y-3">
        <Skeleton className="h-9 w-72" />
        <Skeleton className="h-5 w-96 max-w-full" />
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Skeleton className="h-80 lg:col-span-2" />
        <Skeleton className="h-80" />
      </div>
    </div>
  )
}

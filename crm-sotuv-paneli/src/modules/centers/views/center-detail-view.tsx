"use client"

import {
  ArrowLeftIcon,
  CalendarPlusIcon,
  CircleOffIcon,
  ClockIcon,
  ExternalLinkIcon,
  MapPinIcon,
  PencilIcon,
  PowerIcon,
  SearchXIcon,
  WrenchIcon,
} from "lucide-react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { useState } from "react"

import { paths, ROUTES } from "@/config/routes"
import { useT } from "@/i18n/client"
import { useSession } from "@/modules/auth/components/session-gate"
import { getErrorCode } from "@/services/core/errors"
import { useBreadcrumbLabel } from "@/shared/components/breadcrumb-labels"
import { EmptyState } from "@/shared/components/empty-state"
import { ErrorState } from "@/shared/components/error-state"
import { PageHeader } from "@/shared/components/page-header"
import { pickEnum, useQueryState } from "@/shared/hooks/use-query-state"
import { formatDate } from "@/shared/lib/datetime"
import { Alert, AlertDescription, AlertTitle } from "@/shared/ui/alert"
import { Button } from "@/shared/ui/button"
import { Skeleton } from "@/shared/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/ui/tabs"

import { CenterActivityTab } from "../components/center-activity-tab"
import { CenterStatusBadge, CrmStatusBadge } from "../components/center-badges"
import { CenterOverviewTab } from "../components/center-overview-tab"
import { CenterStatusDialog } from "../components/center-status-dialog"
import { CenterTechnicalTab } from "../components/center-technical-tab"
import { ExtendServiceDialog } from "../components/extend-service-dialog"
import { TechnicalDialog } from "../components/technical-dialog"
import { useCenter } from "../hooks/use-centers"

type DialogKind = "extend" | "status" | "technical"

export function CenterDetailView() {
  const t = useT()
  const { id } = useParams<{ id: string }>()
  const { user, can } = useSession()
  const { get, set } = useQueryState()
  const { data: center, isPending, isError, error, refetch } = useCenter(id)
  const [dialog, setDialog] = useState<DialogKind | null>(null)
  useBreadcrumbLabel(id, center?.name)

  if (isPending) return <DetailSkeleton />

  if (isError) {
    return getErrorCode(error) === "not_found" ? (
      <EmptyState
        icon={SearchXIcon}
        title={t("centers.detail.notFoundTitle")}
        description={t("centers.detail.notFoundDescription")}
        className="rounded-xl border"
        action={
          <Button asChild variant="outline">
            <Link href={ROUTES.centers}>
              <ArrowLeftIcon />
              {t("centers.detail.backToList")}
            </Link>
          </Button>
        }
      />
    ) : (
      <ErrorState error={error} onRetry={() => void refetch()} className="rounded-xl border" />
    )
  }

  const technical = center.technical
  const tabs = technical ? (["overview", "technical", "activity"] as const) : (["overview", "activity"] as const)
  const tab = pickEnum(get("tab"), tabs) ?? "overview"

  // Amallar — rol va egalik bo‘yicha (service ham qayta tekshiradi).
  const isOwner = center.business?.managerId === user._id
  const canEdit = can("centers:edit:own") && isOwner
  const canExtend = can("centers:service:manage") || canEdit
  const canToggle = can("centers:toggle-status")
  const canManageTechnical = can("centers:technical:manage") && !!technical

  return (
    <div className="space-y-6">
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-3">
            {center.name}
            <CenterStatusBadge status={center.status} />
            {technical && <CrmStatusBadge status={technical.crmStatus} />}
          </span>
        }
        description={
          <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="inline-flex items-center gap-1.5">
              <MapPinIcon className="size-4" aria-hidden />
              {center.city}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ClockIcon className="size-4" aria-hidden />
              {t("centers.columns.connectedAt")}: {formatDate(center.connectedAt)}
            </span>
            {center.website && (
              <a
                href={center.website}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 hover:text-foreground hover:underline"
              >
                <ExternalLinkIcon className="size-4" aria-hidden />
                {center.website.replace(/^https?:\/\//, "")}
              </a>
            )}
          </span>
        }
        actions={
          <>
            {canManageTechnical && (
              <Button variant="outline" onClick={() => setDialog("technical")}>
                <WrenchIcon />
                {t("centers.detail.actions.editTechnical")}
              </Button>
            )}
            {canEdit && (
              <Button asChild variant="outline">
                <Link href={paths.centerEdit(center._id)}>
                  <PencilIcon />
                  {t("centers.detail.actions.edit")}
                </Link>
              </Button>
            )}
            {canToggle && (
              <Button
                variant={center.status === "active" ? "outline" : "default"}
                className={center.status === "active" ? "text-destructive hover:text-destructive" : undefined}
                onClick={() => setDialog("status")}
              >
                <PowerIcon />
                {center.status === "active" ? t("centers.detail.actions.deactivate") : t("centers.detail.actions.activate")}
              </Button>
            )}
            {canExtend && (
              <Button onClick={() => setDialog("extend")}>
                <CalendarPlusIcon />
                {t("centers.detail.actions.extend")}
              </Button>
            )}
          </>
        }
      />

      {center.status === "inactive" && (
        <Alert variant="destructive">
          <CircleOffIcon />
          <AlertTitle>{t("centers.detail.inactiveTitle")}</AlertTitle>
          {center.statusReason && (
            <AlertDescription>{t("centers.detail.inactiveReason", { reason: center.statusReason })}</AlertDescription>
          )}
        </Alert>
      )}

      {technical?.crmStatus === "pending" && (
        <Alert>
          <WrenchIcon />
          <AlertTitle>{t("centers.detail.pendingTitle")}</AlertTitle>
          <AlertDescription>{t("centers.detail.pendingDescription")}</AlertDescription>
        </Alert>
      )}

      <Tabs value={tab} onValueChange={(value) => set({ tab: value === "overview" ? undefined : value }, { resetPage: false })}>
        <TabsList>
          {tabs.map((value) => (
            <TabsTrigger key={value} value={value}>
              {t(`centers.detail.tabs.${value}`)}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="overview" className="mt-4">
          <CenterOverviewTab center={center} />
        </TabsContent>
        {technical && (
          <TabsContent value="technical" className="mt-4">
            <CenterTechnicalTab technical={technical} />
          </TabsContent>
        )}
        <TabsContent value="activity" className="mt-4">
          <CenterActivityTab centerId={center._id} />
        </TabsContent>
      </Tabs>

      {canExtend && (
        <ExtendServiceDialog
          key={`extend-${center.service.endDate}`}
          center={center}
          open={dialog === "extend"}
          onOpenChange={(open) => setDialog(open ? "extend" : null)}
        />
      )}
      {canToggle && (
        <CenterStatusDialog
          key={`status-${center.status}`}
          center={center}
          open={dialog === "status"}
          onOpenChange={(open) => setDialog(open ? "status" : null)}
        />
      )}
      {canManageTechnical && (
        <TechnicalDialog
          key={`technical-${center.updatedAt}`}
          center={center}
          open={dialog === "technical"}
          onOpenChange={(open) => setDialog(open ? "technical" : null)}
        />
      )}
    </div>
  )
}

function DetailSkeleton() {
  return (
    <div className="space-y-6" aria-busy>
      <div className="space-y-3">
        <Skeleton className="h-9 w-72" />
        <Skeleton className="h-5 w-96 max-w-full" />
      </div>
      <Skeleton className="h-9 w-64" />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Skeleton className="h-56" />
        <Skeleton className="h-56" />
      </div>
    </div>
  )
}

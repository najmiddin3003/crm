"use client"

import { ExternalLinkIcon, MailIcon, PhoneIcon } from "lucide-react"

import { useT } from "@/i18n/client"
import { InfoList, InfoRow } from "@/shared/components/info-list"
import { calendarDaysUntil, formatDate } from "@/shared/lib/datetime"
import { Badge } from "@/shared/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/card"
import { Progress } from "@/shared/ui/progress"

import { getServiceProgress, getServiceState } from "../lib/service-state"
import type { Center } from "../types"
import { ServiceStateBadge } from "./center-badges"

export function CenterOverviewTab({ center }: { center: Center }) {
  const t = useT()
  const elapsed = getServiceProgress(center.service)
  const days = calendarDaysUntil(center.service.endDate)
  const notSet = <span className="font-normal text-muted-foreground">{t("centers.detail.fields.notSet")}</span>

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <CardTitle>{t("centers.detail.sections.service")}</CardTitle>
          <ServiceStateBadge state={getServiceState(center.service.endDate)} />
        </CardHeader>
        <CardContent className="space-y-5">
          <InfoList>
            <InfoRow label={t("centers.detail.fields.startDate")}>{formatDate(center.service.startDate)}</InfoRow>
            <InfoRow label={t("centers.detail.fields.endDate")}>{formatDate(center.service.endDate)}</InfoRow>
            <InfoRow label={t("centers.detail.fields.remaining")}>
              {days >= 0 ? t("centers.daysLeft", { count: days }) : t("centers.daysOverdue", { count: -days })}
            </InfoRow>
          </InfoList>
          <div className="space-y-2">
            <Progress value={elapsed} aria-label={t("centers.detail.fields.elapsed", { percent: elapsed })} />
            <p className="text-xs text-muted-foreground">{t("centers.detail.fields.elapsed", { percent: elapsed })}</p>
          </div>
        </CardContent>
      </Card>

      {center.contact && (
        <Card>
          <CardHeader>
            <CardTitle>{t("centers.detail.sections.contact")}</CardTitle>
          </CardHeader>
          <CardContent>
            <InfoList>
              <InfoRow label={t("centers.detail.fields.fullName")}>{center.contact.fullName}</InfoRow>
              <InfoRow label={t("centers.detail.fields.phone")}>
                <a href={`tel:${center.contact.phone.replace(/\s/g, "")}`} className="inline-flex items-center gap-1.5 hover:underline">
                  <PhoneIcon className="size-3.5 text-muted-foreground" aria-hidden />
                  <span className="whitespace-nowrap">{center.contact.phone}</span>
                </a>
              </InfoRow>
              <InfoRow label={t("centers.detail.fields.email")}>
                {center.contact.email ? (
                  <a href={`mailto:${center.contact.email}`} className="inline-flex min-w-0 items-center gap-1.5 hover:underline">
                    <MailIcon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                    <span className="truncate">{center.contact.email}</span>
                  </a>
                ) : (
                  notSet
                )}
              </InfoRow>
            </InfoList>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>{t("centers.detail.sections.info")}</CardTitle>
        </CardHeader>
        <CardContent>
          <InfoList>
            <InfoRow label={t("centers.detail.fields.city")}>{center.city}</InfoRow>
            <InfoRow label={t("centers.detail.fields.website")}>
              {center.website ? (
                <a
                  href={center.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-w-0 items-center gap-1.5 hover:underline"
                >
                  <span className="truncate">{center.website.replace(/^https?:\/\//, "")}</span>
                  <ExternalLinkIcon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                </a>
              ) : (
                notSet
              )}
            </InfoRow>
            <InfoRow label={t("centers.detail.fields.connectedAt")}>{formatDate(center.connectedAt)}</InfoRow>
          </InfoList>
        </CardContent>
      </Card>

      {center.business && (
        <Card>
          <CardHeader>
            <CardTitle>{t("centers.detail.sections.sales")}</CardTitle>
          </CardHeader>
          <CardContent>
            <InfoList>
              <InfoRow label={t("centers.detail.fields.manager")}>{center.business.managerName}</InfoRow>
              {center.business.leadId && (
                <InfoRow label={t("centers.detail.fields.fromLead")}>
                  <Badge variant="secondary">{t("common.yes")}</Badge>
                </InfoRow>
              )}
              <InfoRow label={t("centers.detail.fields.notes")}>
                {center.business.notes ? <span className="text-pretty">{center.business.notes}</span> : notSet}
              </InfoRow>
            </InfoList>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

"use client"

import { useT } from "@/i18n/client"
import { CopyButton } from "@/shared/components/copy-button"
import { InfoList, InfoRow } from "@/shared/components/info-list"
import { formatDate, formatDateTime } from "@/shared/lib/datetime"
import { formatNumber } from "@/shared/lib/number"
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/card"

import type { CenterTechnical } from "../types"
import { CrmStatusBadge, DomainHealthBadge, SslStatusBadge } from "./center-badges"

export function CenterTechnicalTab({ technical }: { technical: CenterTechnical }) {
  const t = useT()
  const notSet = <span className="font-normal text-muted-foreground">{t("centers.detail.fields.notSet")}</span>
  // Monitoring natijalari (javob vaqti, domen/SSL holati) qo‘lda kiritilmaydi — tekshiruvdan keladi.
  const notChecked = <span className="font-normal text-muted-foreground">{t("centers.detail.fields.notChecked")}</span>

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <CardTitle>{t("centers.detail.sections.crm")}</CardTitle>
          <CrmStatusBadge status={technical.crmStatus} />
        </CardHeader>
        <CardContent>
          <InfoList>
            <InfoRow label={t("centers.detail.fields.crmVersion")}>
              {technical.crmVersion ? <span className="font-mono">v{technical.crmVersion}</span> : notSet}
            </InfoRow>
            <InfoRow label={t("centers.detail.fields.responseTime")}>
              {technical.responseTimeMs !== null ? (
                <span className="font-mono">{formatNumber(technical.responseTimeMs)} ms</span>
              ) : (
                notChecked
              )}
            </InfoRow>
            <InfoRow label={t("centers.detail.fields.lastChecked")}>
              {technical.lastCheckedAt ? formatDateTime(technical.lastCheckedAt) : notChecked}
            </InfoRow>
          </InfoList>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("centers.detail.sections.domain")}</CardTitle>
        </CardHeader>
        <CardContent>
          <InfoList>
            <InfoRow label={t("centers.detail.fields.domain")}>
              {technical.domain ? (
                <>
                  <span className="truncate font-mono">{technical.domain}</span>
                  <CopyButton value={technical.domain} label={technical.domain} />
                </>
              ) : (
                notSet
              )}
            </InfoRow>
            <InfoRow label={t("centers.detail.fields.domainStatus")}>
              {technical.domainStatus ? <DomainHealthBadge health={technical.domainStatus} /> : notChecked}
            </InfoRow>
            <InfoRow label={t("centers.detail.fields.ssl")}>
              {technical.sslStatus && technical.sslExpiresAt ? (
                <span className="flex flex-wrap items-center gap-2 sm:justify-end">
                  <SslStatusBadge status={technical.sslStatus} />
                  <span className="font-normal text-muted-foreground">
                    {t("centers.detail.fields.sslExpires", { date: formatDate(technical.sslExpiresAt, "short") })}
                  </span>
                </span>
              ) : (
                notChecked
              )}
            </InfoRow>
          </InfoList>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("centers.detail.sections.server")}</CardTitle>
        </CardHeader>
        <CardContent>
          <InfoList>
            <InfoRow label={t("centers.detail.fields.serverName")}>{technical.serverName ?? notSet}</InfoRow>
            <InfoRow label={t("centers.detail.fields.ip")}>
              {technical.serverIp ? (
                <>
                  <span className="font-mono">{technical.serverIp}</span>
                  <CopyButton value={technical.serverIp} label={technical.serverIp} />
                </>
              ) : (
                notSet
              )}
            </InfoRow>
          </InfoList>
        </CardContent>
      </Card>
    </div>
  )
}

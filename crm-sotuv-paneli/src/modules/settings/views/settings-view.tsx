"use client"

import { DatabaseIcon, RotateCcwIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { useT } from "@/i18n/client"
import { ConfirmDialog } from "@/shared/components/confirm-dialog"
import { ErrorState } from "@/shared/components/error-state"
import { InfoList, InfoRow } from "@/shared/components/info-list"
import { PageHeader } from "@/shared/components/page-header"
import { useErrorMessage } from "@/shared/hooks/use-error-message"
import { formatDateTime } from "@/shared/lib/datetime"
import { Button } from "@/shared/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/card"
import { Skeleton } from "@/shared/ui/skeleton"

import { TelegramCard } from "../components/telegram-card"
import { TelegramChats } from "../components/telegram-chats"
import { useResetDemoData, useSystemInfo, useTelegramSettings } from "../hooks/use-settings"

/** Texnik ma’lumot va (faqat demo rejimda) demo bazani tiklash. */
function SystemCard() {
  const t = useT()
  const errorMessage = useErrorMessage()
  const { data, isPending } = useSystemInfo()
  const reset = useResetDemoData()
  const [confirm, setConfirm] = useState(false)

  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <DatabaseIcon className="size-5 text-primary" aria-hidden />
          {t("settings.system.title")}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        {isPending || !data ? (
          <Skeleton className="h-24" />
        ) : (
          <InfoList>
            <InfoRow label={t("settings.system.dataSource")}>{t(`settings.system.sources.${data.dataSource}`)}</InfoRow>
            {data.mockDbVersion !== null && <InfoRow label={t("settings.system.dbVersion")}>v{data.mockDbVersion}</InfoRow>}
            {data.seededAt && <InfoRow label={t("settings.system.seededAt")}>{formatDateTime(data.seededAt)}</InfoRow>}
          </InfoList>
        )}
        {reset.available && (
          <Button variant="outline" onClick={() => setConfirm(true)}>
            <RotateCcwIcon />
            {t("settings.system.reset")}
          </Button>
        )}
      </CardContent>
      {reset.available && (
        <ConfirmDialog
          open={confirm}
          onOpenChange={setConfirm}
          title={t("settings.system.resetTitle")}
          description={t("settings.system.resetDescription")}
          confirmLabel={t("settings.system.reset")}
          destructive
          pending={reset.isPending}
          onConfirm={() =>
            reset.mutate(undefined, {
              onSuccess: () => {
                toast.success(t("settings.system.resetDone"))
                setConfirm(false)
              },
              onError: (error) => toast.error(errorMessage(error)),
            })
          }
        />
      )}
    </Card>
  )
}

/** IT xodimi: Telegram bildirishnomalari va texnik sozlamalar. */
export function SettingsView() {
  const t = useT()
  const telegram = useTelegramSettings()

  return (
    <div className="space-y-6">
      <PageHeader title={t("settings.title")} description={t("settings.description")} />
      {telegram.isError ? (
        <ErrorState error={telegram.error} onRetry={() => void telegram.refetch()} className="rounded-xl border" />
      ) : telegram.isPending ? (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
          <Skeleton className="h-72 xl:col-span-2" />
          <Skeleton className="h-72 xl:col-span-3" />
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-5">
          <div className="min-w-0 space-y-6 xl:col-span-2">
            <TelegramCard key={String(telegram.data.connected)} settings={telegram.data} />
            <SystemCard />
          </div>
          <div className="min-w-0 xl:col-span-3">
            <TelegramChats chats={telegram.data.chats} />
          </div>
        </div>
      )}
    </div>
  )
}

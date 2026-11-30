"use client"

import { BotIcon, InfoIcon, SendIcon, UnplugIcon } from "lucide-react"
import { useId, useLayoutEffect, useState } from "react"
import { toast } from "sonner"

import { env } from "@/config/env"
import { useT } from "@/i18n/client"
import { getErrorCode, isAppError } from "@/services/core/errors"
import { ConfirmDialog } from "@/shared/components/confirm-dialog"
import { InfoList, InfoRow } from "@/shared/components/info-list"
import { StatusBadge } from "@/shared/components/status-badge"
import { useErrorMessage } from "@/shared/hooks/use-error-message"
import { formatDateTime } from "@/shared/lib/datetime"
import { Alert, AlertDescription } from "@/shared/ui/alert"
import { Button } from "@/shared/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/ui/card"
import { Field, FieldDescription, FieldError, FieldLabel } from "@/shared/ui/field"
import { Input } from "@/shared/ui/input"
import { Spinner } from "@/shared/ui/spinner"

import { useConnectTelegram, useDisconnectTelegram, useSendTelegramTest } from "../hooks/use-settings"
import type { TelegramSettings } from "../types"

/**
 * Bot ulash. Token faqat yuboriladi: holatda vaqtincha turadi, muvaffaqiyatdan keyin va sahifadan
 * chiqilganda (Activity yashirganda ham) tozalanadi; service javobida token yo‘q.
 */
export function TelegramCard({ settings }: { settings: TelegramSettings }) {
  const t = useT()
  const errorMessage = useErrorMessage()
  const tokenId = useId()
  const connect = useConnectTelegram()
  const disconnect = useDisconnectTelegram()
  const test = useSendTelegramTest()
  const [token, setToken] = useState("")
  const [tokenError, setTokenError] = useState<string | null>(null)
  const [showForm, setShowForm] = useState(!settings.connected)
  const [confirmDisconnect, setConfirmDisconnect] = useState(false)

  // Maxfiy qiymat: sahifa yashirilganda (React Activity) yoki yopilganda tozalanadi.
  useLayoutEffect(() => () => setToken(""), [])

  const submit = () => {
    setTokenError(null)
    connect.mutate(token, {
      onSuccess: (next) => {
        setToken("")
        setShowForm(false)
        toast.success(t("settings.telegram.connectedToast", { bot: next.botUsername ?? "" }))
      },
      onError: (error) => {
        const fields = isAppError(error) ? error.fieldErrors : undefined
        if (fields?.token) setTokenError(t("settings.telegram.tokenInvalid"))
        else if (fields?.telegram === "not_configured") toast.error(t("settings.telegram.notConfigured"))
        else if (getErrorCode(error) === "unavailable") toast.error(t("settings.telegram.unavailable"))
        else toast.error(errorMessage(error))
      },
    })
  }

  const sendTest = () =>
    test.mutate(undefined, {
      onSuccess: ({ sentTo }) => toast.success(t("settings.telegram.testSent", { count: sentTo })),
      onError: (error) => {
        const fields = isAppError(error) ? error.fieldErrors : undefined
        toast.error(
          fields?.telegram ? t("settings.telegram.testNotConnected") : fields?.chats ? t("settings.telegram.testNoChats") : errorMessage(error)
        )
      },
    })

  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BotIcon className="size-5 text-primary" aria-hidden />
          {t("settings.telegram.title")}
        </CardTitle>
        <CardDescription>{t("settings.telegram.description")}</CardDescription>
        <CardAction>
          <StatusBadge tone={settings.connected ? "success" : "neutral"}>
            {settings.connected ? t("settings.telegram.connected") : t("settings.telegram.disconnected")}
          </StatusBadge>
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-5">
        {settings.connected && (
          <InfoList>
            <InfoRow label={t("settings.telegram.bot")}>
              <span className="font-mono">@{settings.botUsername}</span>
            </InfoRow>
            <InfoRow label={t("settings.telegram.connectedAt")}>
              {settings.connectedAt ? formatDateTime(settings.connectedAt) : "—"}
            </InfoRow>
            <InfoRow label={t("settings.telegram.lastTest")}>
              {settings.lastTestAt ? formatDateTime(settings.lastTestAt) : (
                <span className="font-normal text-muted-foreground">{t("settings.telegram.never")}</span>
              )}
            </InfoRow>
          </InfoList>
        )}

        {showForm ? (
          <form
            noValidate
            autoComplete="off"
            onSubmit={(event) => {
              event.preventDefault()
              submit()
            }}
            className="space-y-3"
          >
            <Field data-invalid={!!tokenError}>
              <FieldLabel htmlFor={tokenId}>{t("settings.telegram.token")}</FieldLabel>
              <Input
                id={tokenId}
                type="password"
                autoComplete="off"
                spellCheck={false}
                value={token}
                placeholder={t("settings.telegram.tokenPlaceholder")}
                onChange={(event) => setToken(event.target.value)}
                aria-invalid={!!tokenError}
                className="font-mono"
              />
              {tokenError ? <FieldError>{tokenError}</FieldError> : <FieldDescription>{t("settings.telegram.tokenHint")}</FieldDescription>}
            </Field>
            {env.dataSource === "mock" && (
              <Alert>
                <InfoIcon />
                <AlertDescription>{t("settings.telegram.demoNotice")}</AlertDescription>
              </Alert>
            )}
            <div className="flex flex-wrap justify-end gap-2">
              {settings.connected && (
                <Button type="button" variant="ghost" onClick={() => setShowForm(false)} disabled={connect.isPending}>
                  {t("settings.chats.form.cancel")}
                </Button>
              )}
              <Button type="submit" disabled={!token.trim() || connect.isPending}>
                {connect.isPending && <Spinner />}
                {t("settings.telegram.connect")}
              </Button>
            </div>
          </form>
        ) : (
          <div className="flex flex-wrap gap-2">
            <Button onClick={sendTest} disabled={test.isPending}>
              {test.isPending ? <Spinner /> : <SendIcon />}
              {t("settings.telegram.test")}
            </Button>
            <Button variant="outline" onClick={() => setShowForm(true)}>
              {t("settings.telegram.reconnect")}
            </Button>
            <Button variant="ghost" className="text-destructive hover:text-destructive" onClick={() => setConfirmDisconnect(true)}>
              <UnplugIcon />
              {t("settings.telegram.disconnect")}
            </Button>
          </div>
        )}

        <p className="text-xs text-pretty text-muted-foreground">{t("settings.telegram.webhookNote")}</p>
      </CardContent>

      <ConfirmDialog
        open={confirmDisconnect}
        onOpenChange={setConfirmDisconnect}
        title={t("settings.telegram.disconnectTitle")}
        description={t("settings.telegram.disconnectDescription")}
        confirmLabel={t("settings.telegram.disconnect")}
        destructive
        pending={disconnect.isPending}
        onConfirm={() =>
          disconnect.mutate(undefined, {
            onSuccess: () => {
              toast.success(t("settings.telegram.disconnectedToast"))
              setConfirmDisconnect(false)
              setShowForm(true)
            },
            onError: (error) => toast.error(errorMessage(error)),
          })
        }
      />
    </Card>
  )
}

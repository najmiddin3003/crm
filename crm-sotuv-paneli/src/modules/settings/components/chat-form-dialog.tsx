"use client"

import { useId, useState } from "react"
import { toast } from "sonner"

import { useT } from "@/i18n/client"
import { NOTIFICATION_KIND_GROUP_KEYS, NOTIFICATION_KIND_GROUPS } from "@/modules/notifications/kinds"
import type { NotificationKind } from "@/modules/notifications/types"
import { isAppError } from "@/services/core/errors"
import { useErrorMessage } from "@/shared/hooks/use-error-message"
import { Button } from "@/shared/ui/button"
import { Checkbox } from "@/shared/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog"
import { Field, FieldDescription, FieldError, FieldLabel } from "@/shared/ui/field"
import { Input } from "@/shared/ui/input"
import { Spinner } from "@/shared/ui/spinner"
import { Switch } from "@/shared/ui/switch"

import { useAddTelegramChat, useUpdateTelegramChat } from "../hooks/use-settings"
import type { TelegramChat } from "../types"

const CHAT_ID = /^-?\d{5,16}$/

interface ChatFormDialogProps {
  chat?: TelegramChat
  open: boolean
  onOpenChange: (open: boolean) => void
}

type Errors = Partial<Record<"title" | "chatId" | "kinds", string>>

/** Telegram chat: nomi, ID, yoqilganmi va qaysi bildirishnoma turlari yuboriladi. */
export function ChatFormDialog({ chat, open, onOpenChange }: ChatFormDialogProps) {
  const t = useT()
  const errorMessage = useErrorMessage()
  const idPrefix = useId()
  const add = useAddTelegramChat()
  const update = useUpdateTelegramChat()
  const [title, setTitle] = useState(chat?.title ?? "")
  const [chatId, setChatId] = useState(chat?.chatId ?? "")
  const [isActive, setIsActive] = useState(chat?.isActive ?? true)
  const [kinds, setKinds] = useState<NotificationKind[]>(chat?.kinds ?? [])
  const [errors, setErrors] = useState<Errors>({})
  const pending = add.isPending || update.isPending
  const id = (name: string) => `${idPrefix}-${name}`

  const toggleKind = (kind: NotificationKind, checked: boolean) =>
    setKinds((current) => (checked ? [...new Set([...current, kind])] : current.filter((k) => k !== kind)))
  const toggleGroup = (group: readonly NotificationKind[], checked: boolean) =>
    setKinds((current) => (checked ? [...new Set([...current, ...group])] : current.filter((k) => !group.includes(k))))

  const validate = (): Errors => {
    const next: Errors = {}
    if (title.trim().length < 2) next.title = t("settings.chats.validation.title")
    if (!CHAT_ID.test(chatId.trim())) next.chatId = t("settings.chats.validation.chatId")
    if (kinds.length === 0) next.kinds = t("settings.chats.validation.kinds")
    return next
  }

  const submit = () => {
    const next = validate()
    setErrors(next)
    if (Object.keys(next).length > 0) return
    const input = { title: title.trim(), chatId: chatId.trim(), isActive, kinds }
    const options = {
      onSuccess: () => {
        toast.success(chat ? t("settings.chats.saved") : t("settings.chats.added"))
        onOpenChange(false)
      },
      onError: (error: unknown) => {
        if (isAppError(error) && error.fieldErrors?.chatId === "duplicate") {
          setErrors({ chatId: t("settings.chats.validation.chatIdDuplicate") })
        } else toast.error(errorMessage(error))
      },
    }
    if (chat) update.mutate({ id: chat._id, input }, options)
    else add.mutate(input, options)
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{chat ? t("settings.chats.form.editTitle") : t("settings.chats.form.createTitle")}</DialogTitle>
          <DialogDescription>{t("settings.chats.form.description")}</DialogDescription>
        </DialogHeader>
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            submit()
          }}
          className="space-y-5"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field data-invalid={!!errors.title}>
              <FieldLabel htmlFor={id("title")}>{t("settings.chats.form.title")}</FieldLabel>
              <Input
                id={id("title")}
                value={title}
                placeholder={t("settings.chats.form.titlePlaceholder")}
                onChange={(event) => setTitle(event.target.value)}
                aria-invalid={!!errors.title}
                autoFocus={!chat}
              />
              {errors.title && <FieldError>{errors.title}</FieldError>}
            </Field>
            <Field data-invalid={!!errors.chatId}>
              <FieldLabel htmlFor={id("chatId")}>{t("settings.chats.form.chatId")}</FieldLabel>
              <Input
                id={id("chatId")}
                value={chatId}
                inputMode="numeric"
                placeholder={t("settings.chats.form.chatIdPlaceholder")}
                onChange={(event) => setChatId(event.target.value)}
                aria-invalid={!!errors.chatId}
                className="font-mono"
              />
              {errors.chatId ? (
                <FieldError>{errors.chatId}</FieldError>
              ) : (
                <FieldDescription>{t("settings.chats.form.chatIdHint")}</FieldDescription>
              )}
            </Field>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5">
            <label htmlFor={id("active")} className="text-sm font-medium">
              {t("settings.chats.form.isActive")}
            </label>
            <Switch id={id("active")} checked={isActive} onCheckedChange={setIsActive} />
          </div>

          <fieldset className="space-y-3" aria-invalid={!!errors.kinds}>
            <legend className="mb-2 text-sm font-medium">{t("settings.chats.form.kinds")}</legend>
            {NOTIFICATION_KIND_GROUP_KEYS.map((group) => {
              const groupKinds = NOTIFICATION_KIND_GROUPS[group]
              const selected = groupKinds.filter((kind) => kinds.includes(kind)).length
              return (
                <div key={group} className="rounded-lg border p-3">
                  <div className="mb-2 flex items-center gap-2">
                    <Checkbox
                      id={id(`group-${group}`)}
                      checked={selected === groupKinds.length ? true : selected > 0 ? "indeterminate" : false}
                      onCheckedChange={(value) => toggleGroup(groupKinds, value === true)}
                    />
                    <label htmlFor={id(`group-${group}`)} className="text-sm font-medium">
                      {t(`settings.kindGroups.${group}`)}
                    </label>
                    <span className="ml-auto text-xs text-muted-foreground tabular-nums">
                      {selected}/{groupKinds.length}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-2 pl-6 sm:grid-cols-2">
                    {groupKinds.map((kind) => (
                      <div key={kind} className="flex min-w-0 items-center gap-2">
                        <Checkbox
                          id={id(kind)}
                          checked={kinds.includes(kind)}
                          onCheckedChange={(value) => toggleKind(kind, value === true)}
                        />
                        <label htmlFor={id(kind)} className="truncate text-sm">
                          {t(`settings.kinds.${kind}`)}
                        </label>
                      </div>
                    ))}
                  </div>
                </div>
              )
            })}
            {errors.kinds && <p className="text-sm text-destructive">{errors.kinds}</p>}
          </fieldset>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
              {t("settings.chats.form.cancel")}
            </Button>
            <Button type="submit" disabled={pending}>
              {pending && <Spinner />}
              {t("settings.chats.form.submit")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

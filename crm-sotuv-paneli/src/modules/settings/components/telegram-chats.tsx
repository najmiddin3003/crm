"use client"

import { MessagesSquareIcon, MoreHorizontalIcon, PencilIcon, PlusIcon, Trash2Icon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { useT } from "@/i18n/client"
import { NOTIFICATION_KIND_GROUP_KEYS, NOTIFICATION_KIND_GROUPS } from "@/modules/notifications/kinds"
import { ConfirmDialog } from "@/shared/components/confirm-dialog"
import { EmptyState } from "@/shared/components/empty-state"
import { useErrorMessage } from "@/shared/hooks/use-error-message"
import { Badge } from "@/shared/ui/badge"
import { Button } from "@/shared/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui/dropdown-menu"
import { Switch } from "@/shared/ui/switch"

import { useRemoveTelegramChat, useUpdateTelegramChat } from "../hooks/use-settings"
import type { TelegramChat } from "../types"
import { ChatFormDialog } from "./chat-form-dialog"

type DialogState = { kind: "form"; chat?: TelegramChat; key: number } | { kind: "remove"; chat: TelegramChat; key: number } | null

/** Telegram chatlari: har biriga qaysi bo‘lim xabarlari ketadi, yoqish/o‘chirish. */
export function TelegramChats({ chats }: { chats: TelegramChat[] }) {
  const t = useT()
  const errorMessage = useErrorMessage()
  const update = useUpdateTelegramChat()
  const remove = useRemoveTelegramChat()
  const [dialog, setDialog] = useState<DialogState>(null)
  const close = (open: boolean) => {
    if (!open) setDialog(null)
  }

  const toggle = (chat: TelegramChat, isActive: boolean) =>
    update.mutate({ id: chat._id, input: { isActive } }, { onError: (error) => toast.error(errorMessage(error)) })

  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle>{t("settings.chats.title")}</CardTitle>
        <CardDescription>{t("settings.chats.description")}</CardDescription>
        <CardAction>
          <Button size="sm" onClick={() => setDialog({ kind: "form", key: Date.now() })}>
            <PlusIcon />
            {t("settings.chats.add")}
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        {chats.length === 0 ? (
          <EmptyState icon={MessagesSquareIcon} title={t("settings.chats.empty")} className="py-6" />
        ) : (
          <ul className="divide-y">
            {chats.map((chat) => (
              <li key={chat._id} className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 space-y-2">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{chat.title}</p>
                    <p className="font-mono text-xs text-muted-foreground">{chat.chatId}</p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {NOTIFICATION_KIND_GROUP_KEYS.map((group) => {
                      const count = NOTIFICATION_KIND_GROUPS[group].filter((kind) => chat.kinds.includes(kind)).length
                      if (count === 0) return null
                      return (
                        <Badge key={group} variant="outline" className="font-normal">
                          {t(`settings.kindGroups.${group}`)} · {count}/{NOTIFICATION_KIND_GROUPS[group].length}
                        </Badge>
                      )
                    })}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="text-xs text-muted-foreground">
                    {chat.isActive ? t("settings.chats.active") : t("settings.chats.inactive")}
                  </span>
                  <Switch
                    checked={chat.isActive}
                    onCheckedChange={(value) => toggle(chat, value)}
                    aria-label={t("settings.chats.toggle", { title: chat.title })}
                  />
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon-sm" aria-label={`${t("settings.chats.menu")}: ${chat.title}`}>
                        <MoreHorizontalIcon />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onSelect={() => setDialog({ kind: "form", chat, key: Date.now() })}>
                        <PencilIcon />
                        {t("settings.chats.edit")}
                      </DropdownMenuItem>
                      <DropdownMenuItem variant="destructive" onSelect={() => setDialog({ kind: "remove", chat, key: Date.now() })}>
                        <Trash2Icon />
                        {t("settings.chats.remove")}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>

      {dialog?.kind === "form" && <ChatFormDialog key={dialog.key} chat={dialog.chat} open onOpenChange={close} />}
      {dialog?.kind === "remove" && (
        <ConfirmDialog
          open
          onOpenChange={close}
          title={t("settings.chats.removeTitle")}
          description={t("settings.chats.removeDescription", { title: dialog.chat.title })}
          confirmLabel={t("settings.chats.remove")}
          destructive
          pending={remove.isPending}
          onConfirm={() =>
            remove.mutate(dialog.chat._id, {
              onSuccess: () => {
                toast.success(t("settings.chats.removed"))
                setDialog(null)
              },
              onError: (error) => toast.error(errorMessage(error)),
            })
          }
        />
      )}
    </Card>
  )
}

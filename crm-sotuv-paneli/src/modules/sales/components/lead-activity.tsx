"use client"

import {
  ArrowRightLeftIcon,
  HistoryIcon,
  PhoneIcon,
  PresentationIcon,
  StickyNoteIcon,
  UsersIcon,
  type LucideIcon,
} from "lucide-react"
import { useId, useState } from "react"
import { toast } from "sonner"

import { useT } from "@/i18n/client"
import { EmptyState } from "@/shared/components/empty-state"
import { ErrorState } from "@/shared/components/error-state"
import { useErrorMessage } from "@/shared/hooks/use-error-message"
import { formatDateTime } from "@/shared/lib/datetime"
import { cn } from "@/shared/lib/utils"
import { Button } from "@/shared/ui/button"
import { Field, FieldError, FieldLabel } from "@/shared/ui/field"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/ui/select"
import { Skeleton } from "@/shared/ui/skeleton"
import { Spinner } from "@/shared/ui/spinner"
import { Textarea } from "@/shared/ui/textarea"

import { useAddLeadActivity, useLeadActivities } from "../hooks/use-sales"
import type { AddLeadActivityInput, LeadActivity, LeadActivityType, LeadStage } from "../types"

const TYPE_ICON: Record<LeadActivityType, LucideIcon> = {
  call: PhoneIcon,
  meeting: UsersIcon,
  demo: PresentationIcon,
  note: StickyNoteIcon,
  stage_change: ArrowRightLeftIcon,
}

const INPUT_TYPES: AddLeadActivityInput["type"][] = ["call", "meeting", "demo", "note"]

/** Lid bo‘yicha qo‘ng‘iroq, uchrashuv, demo yoki izoh qo‘shish. */
export function LeadActivityForm({ leadId }: { leadId: string }) {
  const t = useT()
  const errorMessage = useErrorMessage()
  const add = useAddLeadActivity()
  const idPrefix = useId()
  const [type, setType] = useState<AddLeadActivityInput["type"]>("call")
  const [text, setText] = useState("")
  const [touched, setTouched] = useState(false)
  const invalid = text.trim().length < 3

  const submit = () => {
    setTouched(true)
    if (invalid) return
    add.mutate(
      { leadId, input: { type, text: text.trim() } },
      {
        onSuccess: () => {
          toast.success(t("sales.activityForm.added"))
          setText("")
          setTouched(false)
        },
        onError: (error) => toast.error(errorMessage(error)),
      }
    )
  }

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        submit()
      }}
      className="space-y-3 rounded-lg border bg-muted/30 p-4"
    >
      <p className="text-sm font-medium">{t("sales.activityForm.title")}</p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[11rem_minmax(0,1fr)]">
        <Field>
          <FieldLabel htmlFor={`${idPrefix}-type`} className="sr-only">
            {t("sales.activityForm.type")}
          </FieldLabel>
          <Select value={type} onValueChange={(value) => setType(value as AddLeadActivityInput["type"])}>
            <SelectTrigger id={`${idPrefix}-type`} className="w-full bg-background">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {INPUT_TYPES.map((value) => (
                <SelectItem key={value} value={value}>
                  {t(`enums.leadActivityType.${value}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field data-invalid={touched && invalid} className="min-w-0">
          <FieldLabel htmlFor={`${idPrefix}-text`} className="sr-only">
            {t("sales.activityForm.text")}
          </FieldLabel>
          <Textarea
            id={`${idPrefix}-text`}
            value={text}
            rows={2}
            placeholder={t("sales.activityForm.textPlaceholder")}
            onChange={(event) => setText(event.target.value)}
            aria-invalid={touched && invalid}
            className="bg-background"
          />
          {touched && invalid && <FieldError>{t("sales.validation.reason")}</FieldError>}
        </Field>
      </div>
      <div className="flex justify-end">
        <Button type="submit" size="sm" disabled={add.isPending}>
          {add.isPending && <Spinner />}
          {t("sales.activityForm.submit")}
        </Button>
      </div>
    </form>
  )
}

/** Faoliyat tarixi (eng yangisi tepada). */
export function LeadActivityTimeline({ leadId }: { leadId: string }) {
  const t = useT()
  const { data, isPending, isError, error, refetch } = useLeadActivities(leadId)

  const text = (item: LeadActivity) =>
    item.type === "stage_change"
      ? t("sales.lead.stageChangedTo", { stage: t(`enums.leadStage.${item.text as LeadStage}`) })
      : item.text

  if (isError) return <ErrorState error={error} onRetry={() => void refetch()} />
  if (isPending) {
    return (
      <div className="space-y-4">
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    )
  }
  if (!data.length) return <EmptyState icon={HistoryIcon} title={t("sales.lead.activityEmpty")} />

  return (
    <ol className="relative space-y-6">
      {data.map((item, index) => {
        const Icon = TYPE_ICON[item.type]
        return (
          <li key={item._id} className="relative flex gap-4">
            {index < data.length - 1 && (
              <span className="absolute top-9 bottom-[-1.5rem] left-[1.0625rem] w-px bg-border" aria-hidden />
            )}
            <span
              className={cn(
                "flex size-9 shrink-0 items-center justify-center rounded-full border bg-background",
                item.type === "stage_change" ? "text-info" : "text-primary"
              )}
            >
              <Icon className="size-4" aria-hidden />
            </span>
            <div className="min-w-0 pt-1">
              <p className="text-xs font-medium text-muted-foreground">{t(`enums.leadActivityType.${item.type}`)}</p>
              <p className="text-sm text-pretty break-words">{text(item)}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {item.authorName} · {formatDateTime(item.createdAt)}
              </p>
            </div>
          </li>
        )
      })}
    </ol>
  )
}

"use client"

import { useRouter } from "next/navigation"
import { useState, type ReactNode } from "react"
import { toast } from "sonner"

import { paths } from "@/config/routes"
import { useT } from "@/i18n/client"
import { useErrorMessage } from "@/shared/hooks/use-error-message"
import { addMonthsToDateKey, dateKey, fromDateKey } from "@/shared/lib/datetime"
import { Button } from "@/shared/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/dialog"
import { Field, FieldError, FieldGroup, FieldLabel } from "@/shared/ui/field"
import { Input } from "@/shared/ui/input"
import { Spinner } from "@/shared/ui/spinner"
import { Textarea } from "@/shared/ui/textarea"

import { useConvertLead, useMoveLeadStage, useUpdateLead } from "../hooks/use-sales"
import type { Lead, LeadStage } from "../types"

const LOST_PRESETS = ["price", "competitor", "notNow", "noAnswer"] as const
const URL_PATTERN = /^https?:\/\/[^\s/$.?#][^\s]*\.[^\s]{2,}$/i

interface LeadDialogProps {
  lead: Lead
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** Rad etish: sabab majburiy (tayyor variantlar bor). */
export function LostReasonDialog({ lead, open, onOpenChange }: LeadDialogProps) {
  const t = useT()
  const errorMessage = useErrorMessage()
  const move = useMoveLeadStage()
  const [reason, setReason] = useState("")
  const [touched, setTouched] = useState(false)
  const invalid = reason.trim().length < 3

  const submit = () => {
    setTouched(true)
    if (invalid) return
    move.mutate(
      { id: lead._id, stage: "lost", lostReason: reason.trim() },
      {
        onSuccess: () => {
          toast.success(t("sales.lost.done", { name: lead.centerName }))
          onOpenChange(false)
        },
        onError: (error) => toast.error(errorMessage(error)),
      }
    )
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !move.isPending && onOpenChange(next)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("sales.lost.title")}</DialogTitle>
          <DialogDescription>{t("sales.lost.description", { name: lead.centerName })}</DialogDescription>
        </DialogHeader>
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            submit()
          }}
          className="space-y-4"
        >
          <div className="flex flex-wrap gap-2">
            {LOST_PRESETS.map((key) => (
              <Button key={key} type="button" variant="outline" size="xs" onClick={() => setReason(t(`sales.lost.presets.${key}`))}>
                {t(`sales.lost.presets.${key}`)}
              </Button>
            ))}
          </div>
          <Field data-invalid={touched && invalid}>
            <FieldLabel htmlFor="lost-reason">{t("sales.lost.reason")}</FieldLabel>
            <Textarea id="lost-reason" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} aria-invalid={touched && invalid} />
            {touched && invalid && <FieldError>{t("sales.validation.reason")}</FieldError>}
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={move.isPending}>
              {t("common.actions.cancel")}
            </Button>
            <Button type="submit" variant="destructive" disabled={move.isPending}>
              {move.isPending && <Spinner />}
              {t("sales.lost.submit")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** Sotildi: xizmat muddati bilan markaz yaratiladi, IT'ga vazifa tushadi. */
export function ConvertLeadDialog({ lead, open, onOpenChange }: LeadDialogProps) {
  const t = useT()
  const router = useRouter()
  const errorMessage = useErrorMessage()
  const convert = useConvertLead()
  const today = dateKey(new Date())
  const [startDate, setStartDate] = useState(today)
  const [endDate, setEndDate] = useState(addMonthsToDateKey(today, 12))
  const [website, setWebsite] = useState("")
  const [amount, setAmount] = useState(lead.dealAmount !== null ? String(lead.dealAmount) : "")
  const [touched, setTouched] = useState(false)

  const errors = {
    endDate: !startDate || !endDate ? t("centers.validation.date") : endDate <= startDate ? t("centers.validation.dateOrder") : null,
    website: website && !URL_PATTERN.test(website) ? t("centers.validation.url") : null,
    amount: amount && !/^\d{1,12}$/.test(amount.replace(/\s/g, "")) ? t("sales.validation.amount") : null,
  }
  const hasErrors = Object.values(errors).some(Boolean)

  const submit = () => {
    setTouched(true)
    if (hasErrors) return
    const cleanAmount = amount.replace(/\s/g, "")
    convert.mutate(
      {
        id: lead._id,
        input: {
          service: { startDate: fromDateKey(startDate), endDate: fromDateKey(endDate, true) },
          website: website.trim() || null,
          dealAmount: cleanAmount ? Number(cleanAmount) : null,
        },
      },
      {
        onSuccess: ({ center }) => {
          toast.success(t("sales.convert.done", { name: lead.centerName }), {
            action: { label: t("sales.lead.openCenter"), onClick: () => router.push(paths.center(center._id)) },
          })
          onOpenChange(false)
        },
        onError: (error) => toast.error(errorMessage(error)),
      }
    )
  }

  const field = (id: string, label: string, error: string | null, input: ReactNode) => (
    <Field data-invalid={touched && !!error}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      {input}
      {touched && error && <FieldError>{error}</FieldError>}
    </Field>
  )

  return (
    <Dialog open={open} onOpenChange={(next) => !convert.isPending && onOpenChange(next)}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("sales.convert.title")}</DialogTitle>
          <DialogDescription>{t("sales.convert.description", { name: lead.centerName })}</DialogDescription>
        </DialogHeader>
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            submit()
          }}
          className="space-y-5"
        >
          <FieldGroup className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {field("convert-start", t("sales.convert.startDate"), null, (
              <Input id="convert-start" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            ))}
            {field("convert-end", t("sales.convert.endDate"), errors.endDate, (
              <Input id="convert-end" type="date" value={endDate} min={startDate} onChange={(e) => setEndDate(e.target.value)} aria-invalid={touched && !!errors.endDate} />
            ))}
            <div className="flex flex-wrap gap-2 sm:col-span-2">
              {([1, 3, 6, 12] as const).map((months, i) => (
                <Button key={months} type="button" variant="outline" size="xs" onClick={() => setEndDate(addMonthsToDateKey(startDate || today, months))}>
                  {t(`centers.form.preset.${(["month1", "month3", "month6", "year1"] as const)[i]}`)}
                </Button>
              ))}
            </div>
            {field("convert-website", `${t("sales.convert.website")} (${t("sales.form.optional")})`, errors.website, (
              <Input id="convert-website" type="url" placeholder={t("centers.form.websitePlaceholder")} value={website} onChange={(e) => setWebsite(e.target.value)} aria-invalid={touched && !!errors.website} />
            ))}
            {field("convert-amount", t("sales.convert.amount"), errors.amount, (
              <Input id="convert-amount" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} aria-invalid={touched && !!errors.amount} />
            ))}
          </FieldGroup>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={convert.isPending}>
              {t("common.actions.cancel")}
            </Button>
            <Button type="submit" disabled={convert.isPending}>
              {convert.isPending && <Spinner />}
              {t("sales.convert.submit")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** Keyingi qadamni belgilash yoki olib tashlash. */
export function NextActionDialog({ lead, open, onOpenChange }: LeadDialogProps) {
  const t = useT()
  const errorMessage = useErrorMessage()
  const update = useUpdateLead()
  const [text, setText] = useState(lead.nextAction?.text ?? "")
  const [due, setDue] = useState(lead.nextAction ? dateKey(lead.nextAction.dueAt) : dateKey(new Date()))
  const [touched, setTouched] = useState(false)
  const invalid = !text.trim() || !due

  const save = (nextAction: Lead["nextAction"]) =>
    update.mutate(
      { id: lead._id, input: { nextAction } },
      {
        onSuccess: () => {
          toast.success(t("sales.nextActionDialog.saved"))
          onOpenChange(false)
        },
        onError: (error) => toast.error(errorMessage(error)),
      }
    )

  return (
    <Dialog open={open} onOpenChange={(next) => !update.isPending && onOpenChange(next)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("sales.nextActionDialog.title")}</DialogTitle>
          <DialogDescription>{lead.centerName}</DialogDescription>
        </DialogHeader>
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            setTouched(true)
            if (!invalid) save({ text: text.trim(), dueAt: fromDateKey(due, true) })
          }}
          className="space-y-4"
        >
          <Field data-invalid={touched && !text.trim()}>
            <FieldLabel htmlFor="next-action-text">{t("sales.nextActionDialog.text")}</FieldLabel>
            <Input id="next-action-text" value={text} placeholder={t("sales.nextActionDialog.textPlaceholder")} onChange={(e) => setText(e.target.value)} />
            {touched && !text.trim() && <FieldError>{t("sales.validation.required")}</FieldError>}
          </Field>
          <Field>
            <FieldLabel htmlFor="next-action-due">{t("sales.nextActionDialog.dueAt")}</FieldLabel>
            <Input id="next-action-due" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
          </Field>
          <DialogFooter className="sm:justify-between">
            {lead.nextAction ? (
              <Button type="button" variant="ghost" onClick={() => save(null)} disabled={update.isPending}>
                {t("sales.nextActionDialog.clear")}
              </Button>
            ) : (
              <span />
            )}
            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={update.isPending}>
                {t("common.actions.cancel")}
              </Button>
              <Button type="submit" disabled={update.isPending}>
                {update.isPending && <Spinner />}
                {t("sales.nextActionDialog.submit")}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/**
 * Bosqichni o‘zgartirish bitta joyda: oddiy bosqich — darhol (optimistik),
 * "Rad etildi" — sabab dialogi, "Sotildi" — markaz yaratish dialogi.
 * Doska (sudrab tashlash, menyu) va lid sahifasi shu hook'dan foydalanadi.
 */
export function useStageMover() {
  const t = useT()
  const errorMessage = useErrorMessage()
  const move = useMoveLeadStage()
  const [pending, setPending] = useState<{ lead: Lead; stage: "won" | "lost" } | null>(null)

  const request = (lead: Lead, stage: LeadStage) => {
    if (stage === lead.stage || lead.stage === "won") return
    if (stage === "won" || stage === "lost") {
      setPending({ lead, stage })
      return
    }
    move.mutate(
      { id: lead._id, stage },
      {
        onSuccess: () => toast.success(t("sales.board.moved", { lead: lead.centerName, stage: t(`enums.leadStage.${stage}`) })),
        onError: (error) => toast.error(errorMessage(error)),
      }
    )
  }

  const close = (open: boolean) => {
    if (!open) setPending(null)
  }

  const dialogs = pending ? (
    pending.stage === "lost" ? (
      <LostReasonDialog key={`lost-${pending.lead._id}`} lead={pending.lead} open onOpenChange={close} />
    ) : (
      <ConvertLeadDialog key={`won-${pending.lead._id}`} lead={pending.lead} open onOpenChange={close} />
    )
  ) : null

  return { request, dialogs }
}

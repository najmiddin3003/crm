"use client"

import { useId, useState } from "react"
import { toast } from "sonner"

import { useT } from "@/i18n/client"
import { useErrorMessage } from "@/shared/hooks/use-error-message"
import { formatDate } from "@/shared/lib/datetime"
import { Button } from "@/shared/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog"
import { Field, FieldError, FieldLabel } from "@/shared/ui/field"
import { Spinner } from "@/shared/ui/spinner"
import { Textarea } from "@/shared/ui/textarea"

import { useCancelTransaction } from "../hooks/use-finance"
import type { Transaction } from "../types"
import { TransactionAmount } from "./finance-badges"

const PRESETS = ["duplicate", "wrongAmount", "wrongDate", "wrongCategory"] as const

interface CancelTransactionDialogProps {
  transaction: Transaction
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** Yozuvni bekor qilish — o‘chirish emas: sabab majburiy, yozuv tarixda qoladi. */
export function CancelTransactionDialog({ transaction, open, onOpenChange }: CancelTransactionDialogProps) {
  const t = useT()
  const errorMessage = useErrorMessage()
  const cancel = useCancelTransaction()
  const reasonId = useId()
  const [reason, setReason] = useState("")
  const [touched, setTouched] = useState(false)
  const invalid = reason.trim().length < 3

  const submit = () => {
    setTouched(true)
    if (invalid) return
    cancel.mutate(
      { id: transaction._id, reason: reason.trim() },
      {
        onSuccess: () => {
          toast.success(t("finance.cancelDialog.done"))
          onOpenChange(false)
        },
        onError: (error) => toast.error(errorMessage(error)),
      }
    )
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !cancel.isPending && onOpenChange(next)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("finance.cancelDialog.title")}</DialogTitle>
          <DialogDescription>{t("finance.cancelDialog.description")}</DialogDescription>
        </DialogHeader>
        <div className="rounded-lg border bg-muted/40 px-3 py-2.5 text-sm">
          <div className="flex items-center justify-between gap-3">
            <span className="min-w-0 truncate font-medium">{transaction.description}</span>
            <TransactionAmount type={transaction.type} amount={transaction.amount} />
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {t(`enums.transactionCategory.${transaction.category}`)} · {formatDate(transaction.date)}
          </p>
        </div>
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            submit()
          }}
          className="space-y-4"
        >
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((key) => (
              <Button
                key={key}
                type="button"
                variant="outline"
                size="xs"
                onClick={() => setReason(t(`finance.cancelDialog.presets.${key}`))}
              >
                {t(`finance.cancelDialog.presets.${key}`)}
              </Button>
            ))}
          </div>
          <Field data-invalid={touched && invalid}>
            <FieldLabel htmlFor={reasonId}>{t("finance.cancelDialog.reason")}</FieldLabel>
            <Textarea
              id={reasonId}
              rows={2}
              value={reason}
              placeholder={t("finance.cancelDialog.reasonPlaceholder")}
              onChange={(event) => setReason(event.target.value)}
              aria-invalid={touched && invalid}
            />
            {touched && invalid && <FieldError>{t("finance.validation.reason")}</FieldError>}
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={cancel.isPending}>
              {t("finance.cancelDialog.back")}
            </Button>
            <Button type="submit" variant="destructive" disabled={cancel.isPending}>
              {cancel.isPending && <Spinner />}
              {t("finance.cancelDialog.submit")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

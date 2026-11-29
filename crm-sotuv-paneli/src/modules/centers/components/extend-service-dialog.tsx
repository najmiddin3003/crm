"use client"

import { useState } from "react"
import { toast } from "sonner"

import { useT } from "@/i18n/client"
import { useErrorMessage } from "@/shared/hooks/use-error-message"
import { addMonthsToDateKey, dateKey, formatDate, fromDateKey } from "@/shared/lib/datetime"
import { Button } from "@/shared/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/dialog"
import { Field, FieldError, FieldLabel } from "@/shared/ui/field"
import { Input } from "@/shared/ui/input"
import { Spinner } from "@/shared/ui/spinner"

import { useUpdateCenterService } from "../hooks/use-centers"
import type { Center } from "../types"

const PRESETS = [
  { months: 1, key: "month1" },
  { months: 3, key: "month3" },
  { months: 6, key: "month6" },
  { months: 12, key: "year1" },
] as const

interface ExtendServiceDialogProps {
  center: Center
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** Xizmat muddatini uzaytirish: yangi sana hozirgi tugash sanasidan (yoki bugundan) keyin. */
export function ExtendServiceDialog({ center, open, onOpenChange }: ExtendServiceDialogProps) {
  const t = useT()
  const errorMessage = useErrorMessage()
  const mutation = useUpdateCenterService()
  const currentEnd = dateKey(center.service.endDate)
  const today = dateKey(new Date())
  // Muddat allaqachon tugagan bo‘lsa — bugundan, aks holda hozirgi tugash sanasidan hisoblanadi.
  const base = currentEnd > today ? currentEnd : today
  const [endDate, setEndDate] = useState(() => addMonthsToDateKey(base, 12))
  const [touched, setTouched] = useState(false)
  const error = !endDate ? t("centers.validation.date") : endDate <= currentEnd ? t("centers.validation.endInPast") : null

  const submit = async () => {
    setTouched(true)
    if (error) return
    try {
      await mutation.mutateAsync({
        id: center._id,
        service: { startDate: center.service.startDate, endDate: fromDateKey(endDate, true) },
      })
      toast.success(t("centers.extend.success", { date: formatDate(fromDateKey(endDate)) }))
      onOpenChange(false)
    } catch (mutationError) {
      toast.error(errorMessage(mutationError))
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !mutation.isPending && onOpenChange(next)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("centers.extend.title")}</DialogTitle>
          <DialogDescription>
            {t("centers.extend.description", { name: center.name, date: formatDate(center.service.endDate) })}
          </DialogDescription>
        </DialogHeader>
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            void submit()
          }}
          className="space-y-4"
        >
          <Field data-invalid={touched && !!error}>
            <FieldLabel htmlFor="extend-end-date">{t("centers.extend.newEndDate")}</FieldLabel>
            <Input
              id="extend-end-date"
              type="date"
              value={endDate}
              min={currentEnd}
              onChange={(event) => setEndDate(event.target.value)}
              aria-invalid={touched && !!error}
            />
            {touched && error && <FieldError>{error}</FieldError>}
          </Field>
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((preset) => (
              <Button
                key={preset.key}
                type="button"
                variant="outline"
                size="xs"
                onClick={() => setEndDate(addMonthsToDateKey(base, preset.months))}
              >
                {t(`centers.form.preset.${preset.key}`)}
              </Button>
            ))}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={mutation.isPending}>
              {t("common.actions.cancel")}
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending && <Spinner />}
              {t("centers.extend.submit")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

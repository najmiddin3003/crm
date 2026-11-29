"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useMemo } from "react"
import { Controller, useForm } from "react-hook-form"
import { toast } from "sonner"

import { useT } from "@/i18n/client"
import { ConfirmDialog } from "@/shared/components/confirm-dialog"
import { useErrorMessage } from "@/shared/hooks/use-error-message"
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
import { Spinner } from "@/shared/ui/spinner"
import { Textarea } from "@/shared/ui/textarea"

import { useSetCenterStatus } from "../hooks/use-centers"
import { createDeactivateSchema } from "../schemas"
import type { Center } from "../types"

interface CenterStatusDialogProps {
  center: Center
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** Aktiv markaz → noaktiv (sabab majburiy). Noaktiv → aktiv (oddiy tasdiqlash). */
export function CenterStatusDialog({ center, open, onOpenChange }: CenterStatusDialogProps) {
  const t = useT()
  const errorMessage = useErrorMessage()
  const mutation = useSetCenterStatus()
  const schema = useMemo(() => createDeactivateSchema(t), [t])
  const form = useForm<{ reason: string }>({ resolver: zodResolver(schema), defaultValues: { reason: "" } })

  const close = (next: boolean) => {
    if (mutation.isPending) return
    if (!next) form.reset()
    onOpenChange(next)
  }

  if (center.status === "inactive") {
    return (
      <ConfirmDialog
        open={open}
        onOpenChange={close}
        title={t("centers.status.activateTitle")}
        description={t("centers.status.activateDescription", { name: center.name })}
        confirmLabel={t("centers.status.activateSubmit")}
        pending={mutation.isPending}
        onConfirm={() =>
          mutation.mutate(
            { id: center._id, status: "active" },
            {
              onSuccess: () => {
                toast.success(t("centers.status.activated"))
                onOpenChange(false)
              },
              onError: (error) => toast.error(errorMessage(error)),
            }
          )
        }
      />
    )
  }

  const submit = form.handleSubmit(async ({ reason }) => {
    try {
      await mutation.mutateAsync({ id: center._id, status: "inactive", reason })
      toast.success(t("centers.status.deactivated"))
      form.reset()
      onOpenChange(false)
    } catch (error) {
      toast.error(errorMessage(error))
    }
  })

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("centers.status.deactivateTitle")}</DialogTitle>
          <DialogDescription>{t("centers.status.deactivateDescription", { name: center.name })}</DialogDescription>
        </DialogHeader>
        <form noValidate onSubmit={submit} className="space-y-4">
          <Controller
            name="reason"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="deactivate-reason">{t("centers.status.reason")}</FieldLabel>
                <Textarea
                  {...field}
                  id="deactivate-reason"
                  rows={3}
                  autoFocus
                  placeholder={t("centers.status.reasonPlaceholder")}
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
              </Field>
            )}
          />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => close(false)} disabled={mutation.isPending}>
              {t("common.actions.cancel")}
            </Button>
            <Button type="submit" variant="destructive" disabled={mutation.isPending}>
              {mutation.isPending && <Spinner />}
              {t("centers.status.deactivateSubmit")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

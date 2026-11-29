"use client"

import { TriangleAlertIcon } from "lucide-react"
import { useId, useState } from "react"
import { toast } from "sonner"

import { useT } from "@/i18n/client"
import { isAppError } from "@/services/core/errors"
import { useErrorMessage } from "@/shared/hooks/use-error-message"
import { Alert, AlertDescription } from "@/shared/ui/alert"
import { Button } from "@/shared/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog"
import { Field, FieldError, FieldLabel } from "@/shared/ui/field"
import { Spinner } from "@/shared/ui/spinner"
import { Textarea } from "@/shared/ui/textarea"

import { useBlockUser, useUserAssignments } from "../hooks/use-users"
import type { User } from "../types"

const PRESETS = ["left", "vacation", "security"] as const

interface BlockUserDialogProps {
  user: User
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** Bloklash: sabab majburiy. Sotuv menejeri bo‘lsa — biriktirilgan markaz va lidlar haqida ogohlantirish. */
export function BlockUserDialog({ user, open, onOpenChange }: BlockUserDialogProps) {
  const t = useT()
  const errorMessage = useErrorMessage()
  const block = useBlockUser()
  const reasonId = useId()
  const assignments = useUserAssignments(user.role === "sales" ? user._id : undefined)
  const [reason, setReason] = useState("")
  const [touched, setTouched] = useState(false)
  const invalid = reason.trim().length < 3
  const hasAssignments = !!assignments.data && (assignments.data.centers > 0 || assignments.data.openLeads > 0)

  const submit = () => {
    setTouched(true)
    if (invalid) return
    block.mutate(
      { id: user._id, reason: reason.trim() },
      {
        onSuccess: () => {
          toast.success(t("users.block.done", { name: user.fullName }))
          onOpenChange(false)
        },
        onError: (error) => {
          const code = isAppError(error) ? error.fieldErrors?.isActive : undefined
          toast.error(code === "last_director" ? t("users.validation.lastDirector") : errorMessage(error))
        },
      }
    )
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !block.isPending && onOpenChange(next)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("users.block.title")}</DialogTitle>
          <DialogDescription>{t("users.block.description", { name: user.fullName })}</DialogDescription>
        </DialogHeader>
        {hasAssignments && (
          <Alert>
            <TriangleAlertIcon />
            <AlertDescription>
              {t("users.block.assignments", {
                centers: assignments.data!.centers,
                leads: assignments.data!.openLeads,
              })}
            </AlertDescription>
          </Alert>
        )}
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
              <Button key={key} type="button" variant="outline" size="xs" onClick={() => setReason(t(`users.block.presets.${key}`))}>
                {t(`users.block.presets.${key}`)}
              </Button>
            ))}
          </div>
          <Field data-invalid={touched && invalid}>
            <FieldLabel htmlFor={reasonId}>{t("users.block.reason")}</FieldLabel>
            <Textarea
              id={reasonId}
              rows={2}
              value={reason}
              placeholder={t("users.block.reasonPlaceholder")}
              onChange={(event) => setReason(event.target.value)}
              aria-invalid={touched && invalid}
            />
            {touched && invalid && <FieldError>{t("users.validation.reason")}</FieldError>}
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={block.isPending}>
              {t("users.block.back")}
            </Button>
            <Button type="submit" variant="destructive" disabled={block.isPending}>
              {block.isPending && <Spinner />}
              {t("users.block.submit")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

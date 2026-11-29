"use client"

import { CheckIcon, KeyRoundIcon, ShieldCheckIcon, UserCogIcon } from "lucide-react"
import { useId, useState } from "react"
import { toast } from "sonner"

import { useT } from "@/i18n/client"
import { useSession } from "@/modules/auth/components/session-gate"
import { ConfirmDialog } from "@/shared/components/confirm-dialog"
import { useErrorMessage } from "@/shared/hooks/use-error-message"
import { formatDate } from "@/shared/lib/datetime"
import { Button } from "@/shared/ui/button"
import { Card, CardContent } from "@/shared/ui/card"
import { Checkbox } from "@/shared/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog"
import { Field, FieldLabel } from "@/shared/ui/field"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/ui/select"
import { Skeleton } from "@/shared/ui/skeleton"
import { Spinner } from "@/shared/ui/spinner"

import { useGrantStaffAccess, useRevokeStaffAccess, useStaffAccess, useUsers } from "../hooks/use-users"

const RULES = ["directorKeeps", "noDirectors", "noDelegate", "autoRevoke"] as const

/** Direktor: IT xodimini tanlaydi va TASDIQLAYDI — shundan keyingina huquq topshiriladi. */
function GrantDialog({ open, onOpenChange, currentId }: { open: boolean; onOpenChange: (open: boolean) => void; currentId: string | null }) {
  const t = useT()
  const errorMessage = useErrorMessage()
  const idPrefix = useId()
  const grant = useGrantStaffAccess()
  const candidates = useUsers({ role: "it", status: "active", pageSize: 100 })
  const [userId, setUserId] = useState("")
  const [confirmed, setConfirmed] = useState(false)
  const options = (candidates.data?.items ?? []).filter((user) => user._id !== currentId)

  const submit = () => {
    if (!userId || !confirmed) return
    grant.mutate(userId, {
      onSuccess: (access) => {
        toast.success(t("users.access.granted", { name: access.delegatedToName ?? "" }))
        onOpenChange(false)
      },
      onError: (error) => toast.error(errorMessage(error)),
    })
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !grant.isPending && onOpenChange(next)}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("users.access.dialogTitle")}</DialogTitle>
          <DialogDescription>{t("users.access.dialogDescription")}</DialogDescription>
        </DialogHeader>
        <ul className="space-y-2 rounded-lg border bg-muted/40 p-3 text-sm">
          {RULES.map((rule) => (
            <li key={rule} className="flex gap-2">
              <CheckIcon className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
              <span>{t(`users.access.rules.${rule}`)}</span>
            </li>
          ))}
        </ul>
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            submit()
          }}
          className="space-y-4"
        >
          <Field>
            <FieldLabel htmlFor={`${idPrefix}-user`}>{t("users.access.employee")}</FieldLabel>
            <Select value={userId} onValueChange={setUserId} disabled={!options.length}>
              <SelectTrigger id={`${idPrefix}-user`} className="w-full">
                <SelectValue
                  placeholder={candidates.isPending || options.length ? t("users.access.employeePlaceholder") : t("users.access.noCandidates")}
                />
              </SelectTrigger>
              <SelectContent>
                {options.map((user) => (
                  <SelectItem key={user._id} value={user._id}>
                    {user.fullName} · {user.email}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <div className="flex items-start gap-3 rounded-lg border p-3">
            <Checkbox
              id={`${idPrefix}-confirm`}
              checked={confirmed}
              onCheckedChange={(value) => setConfirmed(value === true)}
              className="mt-0.5"
            />
            <label htmlFor={`${idPrefix}-confirm`} className="text-sm leading-snug font-medium">
              {t("users.access.confirm")}
            </label>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={grant.isPending}>
              {t("users.form.cancel")}
            </Button>
            <Button type="submit" disabled={!userId || !confirmed || grant.isPending}>
              {grant.isPending && <Spinner />}
              {t("users.access.submit")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/**
 * Xodimlarni boshqarish huquqi kimda. Direktor — topshiradi / qaytarib oladi;
 * huquq topshirilgan IT xodimi — faqat holatni ko‘radi.
 */
export function StaffAccessCard() {
  const t = useT()
  const errorMessage = useErrorMessage()
  const { user, can } = useSession()
  const canDelegate = can("users:delegate")
  const { data: access, isPending } = useStaffAccess()
  const revoke = useRevokeStaffAccess()
  const [dialog, setDialog] = useState<"grant" | "revoke" | null>(null)

  if (isPending) return <Skeleton className="h-20 rounded-xl" />
  if (!access) return null

  const delegatedToMe = access.delegatedTo === user._id
  const text = !access.delegatedTo
    ? t("users.access.onlyDirector")
    : delegatedToMe
      ? t("users.access.delegatedToYou", { by: access.delegatedByName ?? "", date: formatDate(access.delegatedAt!) })
      : t("users.access.delegated", { name: access.delegatedToName ?? "", date: formatDate(access.delegatedAt!) })

  return (
    <Card className="py-4">
      <CardContent className="flex flex-col gap-4 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            {access.delegatedTo ? <UserCogIcon className="size-5" aria-hidden /> : <ShieldCheckIcon className="size-5" aria-hidden />}
          </span>
          <div className="min-w-0">
            <p className="font-medium">{t("users.access.title")}</p>
            <p className="text-sm text-pretty text-muted-foreground">{text}</p>
          </div>
        </div>
        {canDelegate && (
          <div className="flex shrink-0 flex-wrap gap-2">
            {access.delegatedTo && (
              <Button variant="outline" onClick={() => setDialog("revoke")}>
                {t("users.access.revoke")}
              </Button>
            )}
            <Button variant={access.delegatedTo ? "ghost" : "default"} onClick={() => setDialog("grant")}>
              <KeyRoundIcon />
              {access.delegatedTo ? t("users.access.change") : t("users.access.grant")}
            </Button>
          </div>
        )}
      </CardContent>

      {canDelegate && dialog === "grant" && (
        <GrantDialog open onOpenChange={(open) => !open && setDialog(null)} currentId={access.delegatedTo} />
      )}
      {canDelegate && (
        <ConfirmDialog
          open={dialog === "revoke"}
          onOpenChange={(open) => !open && setDialog(null)}
          title={t("users.access.revokeTitle")}
          description={t("users.access.revokeDescription", { name: access.delegatedToName ?? "" })}
          confirmLabel={t("users.access.revoke")}
          destructive
          pending={revoke.isPending}
          onConfirm={() =>
            revoke.mutate(undefined, {
              onSuccess: () => {
                toast.success(t("users.access.revoked"))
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

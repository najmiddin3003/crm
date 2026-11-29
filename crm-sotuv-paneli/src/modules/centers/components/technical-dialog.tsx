"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useMemo } from "react"
import { Controller, useForm } from "react-hook-form"
import { toast } from "sonner"

import { useT } from "@/i18n/client"
import { useServers } from "@/modules/infrastructure/hooks/use-infrastructure"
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
import { Field, FieldError, FieldGroup, FieldLabel } from "@/shared/ui/field"
import { Input } from "@/shared/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/ui/select"
import { Spinner } from "@/shared/ui/spinner"

import { useUpdateCenterTechnical } from "../hooks/use-centers"
import { createTechnicalFormSchema, type TechnicalFormValues } from "../schemas"
import type { Center } from "../types"

const NO_SERVER = "none"

interface TechnicalDialogProps {
  center: Center
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** IT xodimi: CRM manzili, server va CRM versiyasi. */
export function TechnicalDialog({ center, open, onOpenChange }: TechnicalDialogProps) {
  const t = useT()
  const errorMessage = useErrorMessage()
  const mutation = useUpdateCenterTechnical()
  const servers = useServers({ pageSize: 100, sortBy: "name" })
  const schema = useMemo(() => createTechnicalFormSchema(t), [t])
  const form = useForm<TechnicalFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      domain: center.technical?.domain ?? "",
      serverId: center.technical?.serverId ?? NO_SERVER,
      crmVersion: center.technical?.crmVersion ?? "",
    },
  })

  const submit = form.handleSubmit(async (values) => {
    try {
      await mutation.mutateAsync({
        id: center._id,
        input: {
          domain: values.domain || null,
          serverId: values.serverId === NO_SERVER ? null : values.serverId,
          crmVersion: values.crmVersion || null,
        },
      })
      toast.success(t("centers.technical.success"))
      onOpenChange(false)
    } catch (error) {
      toast.error(errorMessage(error))
    }
  })

  return (
    <Dialog open={open} onOpenChange={(next) => !mutation.isPending && onOpenChange(next)}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("centers.technical.title")}</DialogTitle>
          <DialogDescription>{t("centers.technical.description", { name: center.name })}</DialogDescription>
        </DialogHeader>
        <form noValidate onSubmit={submit} className="space-y-6">
          <FieldGroup>
            <Controller
              name="domain"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="tech-domain">{t("centers.technical.domain")}</FieldLabel>
                  <Input
                    {...field}
                    id="tech-domain"
                    className="font-mono"
                    placeholder={t("centers.technical.domainPlaceholder")}
                    autoComplete="off"
                    spellCheck={false}
                    aria-invalid={fieldState.invalid}
                  />
                  {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                </Field>
              )}
            />
            <Controller
              name="serverId"
              control={form.control}
              render={({ field }) => (
                <Field>
                  <FieldLabel htmlFor="tech-server">{t("centers.technical.server")}</FieldLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="tech-server" className="w-full">
                      <SelectValue placeholder={t("centers.technical.serverPlaceholder")} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NO_SERVER}>{t("centers.technical.noServer")}</SelectItem>
                      {servers.data?.items.map((server) => (
                        <SelectItem key={server._id} value={server._id}>
                          <span>{server.name}</span>
                          <span className="font-mono text-xs text-muted-foreground">{server.ipAddress}</span>
                          <span className="text-xs text-muted-foreground">· {t(`enums.serverStatus.${server.status}`)}</span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
              )}
            />
            <Controller
              name="crmVersion"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="tech-version">{t("centers.technical.crmVersion")}</FieldLabel>
                  <Input
                    {...field}
                    id="tech-version"
                    className="font-mono"
                    placeholder={t("centers.technical.crmVersionPlaceholder")}
                    autoComplete="off"
                    aria-invalid={fieldState.invalid}
                  />
                  {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                </Field>
              )}
            />
          </FieldGroup>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={mutation.isPending}>
              {t("common.actions.cancel")}
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending && <Spinner />}
              {t("centers.technical.submit")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

"use client"

import { useParams, useRouter } from "next/navigation"
import { toast } from "sonner"

import { paths, ROUTES } from "@/config/routes"
import { useT } from "@/i18n/client"
import { useSession } from "@/modules/auth/components/session-gate"
import { useBreadcrumbLabel } from "@/shared/components/breadcrumb-labels"
import { ErrorState } from "@/shared/components/error-state"
import { ForbiddenView } from "@/shared/components/forbidden-view"
import { PageHeader } from "@/shared/components/page-header"
import { Skeleton } from "@/shared/ui/skeleton"

import { LeadForm } from "../components/lead-form"
import { useCreateLead, useLead, useUpdateLead } from "../hooks/use-sales"
import { EMPTY_LEAD_FORM, leadToFormValues } from "../schemas"

/** Sotuv menejeri: yangi lid. Sahifa ruxsati — `leads:manage:own` (routes.ts). */
export function LeadCreateView() {
  const t = useT()
  const router = useRouter()
  const create = useCreateLead()

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6">
      <PageHeader title={t("sales.form.createTitle")} description={t("sales.form.createDescription")} />
      <LeadForm
        mode="create"
        defaultValues={EMPTY_LEAD_FORM}
        cancelHref={ROUTES.sales}
        onSubmit={async (input) => {
          const lead = await create.mutateAsync(input)
          toast.success(t("sales.form.created", { name: lead.centerName }))
          router.replace(paths.lead(lead._id))
        }}
      />
    </div>
  )
}

/** O‘z lidini tahrirlash. Direktor yoki boshqa menejer — 403/404. */
export function LeadEditView() {
  const t = useT()
  const router = useRouter()
  const { id } = useParams<{ id: string }>()
  const { user, can } = useSession()
  const { data: lead, isPending, isError, error, refetch } = useLead(id)
  const update = useUpdateLead()
  useBreadcrumbLabel(id, lead?.centerName)

  if (isPending) {
    return (
      <div className="mx-auto w-full max-w-3xl space-y-6">
        <Skeleton className="h-9 w-72" />
        <Skeleton className="h-72" />
        <Skeleton className="h-56" />
      </div>
    )
  }
  if (isError) return <ErrorState error={error} onRetry={() => void refetch()} className="rounded-xl border" />
  if (!can("leads:manage:own") || lead.managerId !== user._id) return <ForbiddenView />

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6">
      <PageHeader title={t("sales.form.editTitle")} description={lead.centerName} />
      <LeadForm
        key={lead.updatedAt}
        mode="edit"
        defaultValues={leadToFormValues(lead)}
        cancelHref={paths.lead(lead._id)}
        onSubmit={async (input) => {
          await update.mutateAsync({ id: lead._id, input })
          toast.success(t("sales.form.updated"))
          router.replace(paths.lead(lead._id))
        }}
      />
    </div>
  )
}

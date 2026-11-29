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
import { dateKey, addMonthsToDateKey } from "@/shared/lib/datetime"
import { Skeleton } from "@/shared/ui/skeleton"

import { CenterForm } from "../components/center-form"
import { useCenter, useCenterFilterOptions, useCreateCenter, useUpdateCenter } from "../hooks/use-centers"
import { centerToFormValues, EMPTY_CENTER_FORM } from "../schemas"

/** Sotuv menejeri: yangi markaz qo‘shish. Sahifa ruxsati — `centers:create` (routes.ts). */
export function CenterCreateView() {
  const t = useT()
  const router = useRouter()
  const create = useCreateCenter()
  const options = useCenterFilterOptions()
  const today = dateKey(new Date())

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6">
      <PageHeader title={t("centers.form.createTitle")} description={t("centers.form.createDescription")} />
      <CenterForm
        mode="create"
        defaultValues={{ ...EMPTY_CENTER_FORM, startDate: today, endDate: addMonthsToDateKey(today, 12) }}
        cities={options.data?.cities ?? []}
        showNotes
        cancelHref={ROUTES.centers}
        onSubmit={async (input) => {
          const center = await create.mutateAsync(input)
          toast.success(t("centers.form.created", { name: center.name }))
          router.replace(paths.center(center._id))
        }}
      />
    </div>
  )
}

/** Sotuv menejeri: o‘z markazini tahrirlash. Boshqa rol yoki boshqa menejer — 403. */
export function CenterEditView() {
  const t = useT()
  const router = useRouter()
  const { id } = useParams<{ id: string }>()
  const { user, can } = useSession()
  const { data: center, isPending, isError, error, refetch } = useCenter(id)
  const update = useUpdateCenter()
  const options = useCenterFilterOptions()
  useBreadcrumbLabel(id, center?.name)

  if (isPending) {
    return (
      <div className="mx-auto w-full max-w-3xl space-y-6">
        <Skeleton className="h-9 w-72" />
        <Skeleton className="h-64" />
        <Skeleton className="h-40" />
      </div>
    )
  }
  if (isError) return <ErrorState error={error} onRetry={() => void refetch()} className="rounded-xl border" />
  if (!can("centers:edit:own") || center.business?.managerId !== user._id) return <ForbiddenView />

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6">
      <PageHeader title={t("centers.form.editTitle")} description={center.name} />
      <CenterForm
        key={center.updatedAt}
        mode="edit"
        defaultValues={centerToFormValues(center)}
        cities={options.data?.cities ?? []}
        showNotes
        cancelHref={paths.center(center._id)}
        onSubmit={async (input) => {
          await update.mutateAsync({ id: center._id, input })
          toast.success(t("centers.form.updated"))
          router.replace(paths.center(center._id))
        }}
      />
    </div>
  )
}

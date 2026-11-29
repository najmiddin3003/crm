"use client"

import { useParams, useRouter } from "next/navigation"
import { toast } from "sonner"

import { paths } from "@/config/routes"
import { useT } from "@/i18n/client"
import { useBreadcrumbLabel } from "@/shared/components/breadcrumb-labels"
import { ErrorState } from "@/shared/components/error-state"
import { ForbiddenView } from "@/shared/components/forbidden-view"
import { PageHeader } from "@/shared/components/page-header"
import { Skeleton } from "@/shared/ui/skeleton"
import { usePermission } from "@/modules/auth/components/can"

import { ServerForm } from "../components/server-form"
import { useCreateServer, useServer, useUpdateServer } from "../hooks/use-infrastructure"
import { EMPTY_SERVER_FORM, serverToFormValues } from "../schemas"

/** Sahifa ruxsati — `infrastructure:manage` (routes.ts). */
export function ServerCreateView() {
  const t = useT()
  const router = useRouter()
  const create = useCreateServer()
  return (
    <div className="mx-auto w-full max-w-3xl space-y-6">
      <PageHeader title={t("infrastructure.serverForm.createTitle")} description={t("infrastructure.serverForm.createDescription")} />
      <ServerForm
        mode="create"
        defaultValues={EMPTY_SERVER_FORM}
        cancelHref={paths.servers}
        onSubmit={async (input) => {
          const server = await create.mutateAsync(input)
          toast.success(t("infrastructure.serverForm.created", { name: server.name }))
          router.replace(paths.server(server._id))
        }}
      />
    </div>
  )
}

export function ServerEditView() {
  const t = useT()
  const router = useRouter()
  const { id } = useParams<{ id: string }>()
  const canManage = usePermission("infrastructure:manage")
  const server = useServer(id)
  const update = useUpdateServer()
  useBreadcrumbLabel(id, server.data?.name)

  if (!canManage) return <ForbiddenView />
  if (server.isPending) {
    return (
      <div className="mx-auto w-full max-w-3xl space-y-6">
        <Skeleton className="h-9 w-72" />
        <Skeleton className="h-64" />
      </div>
    )
  }
  if (server.isError) return <ErrorState error={server.error} onRetry={() => void server.refetch()} className="rounded-xl border" />

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6">
      <PageHeader title={t("infrastructure.serverForm.editTitle")} description={server.data.name} />
      <ServerForm
        key={server.data.updatedAt}
        mode="edit"
        defaultValues={serverToFormValues(server.data)}
        cancelHref={paths.server(server.data._id)}
        onSubmit={async (input) => {
          await update.mutateAsync({ id: server.data._id, input })
          toast.success(t("infrastructure.serverForm.updated"))
          router.replace(paths.server(server.data._id))
        }}
      />
    </div>
  )
}

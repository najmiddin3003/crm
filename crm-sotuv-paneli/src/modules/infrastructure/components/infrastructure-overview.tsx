"use client"

import { ArrowRightIcon, CircleCheckIcon, ListTodoIcon, ServerCrashIcon, ServerIcon, ShieldAlertIcon } from "lucide-react"
import Link from "next/link"

import { paths } from "@/config/routes"
import { useT } from "@/i18n/client"
import { SslStatusBadge, DomainHealthBadge } from "@/modules/centers/components/center-badges"
import { EmptyState } from "@/shared/components/empty-state"
import { StatCard } from "@/shared/components/stat-card"
import { formatRelativeDays } from "@/shared/lib/datetime"
import { formatDuration, formatNumber } from "@/shared/lib/number"
import { Button } from "@/shared/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/ui/card"
import { Skeleton } from "@/shared/ui/skeleton"

import { useDomains, useInfrastructureOverview, useItTasks, useServers } from "../hooks/use-infrastructure"
import { getDomainHealth } from "../lib/expiry"
import { ServerStatusBadge, TaskTypeBadge } from "./infrastructure-badges"
import { UsageMeter } from "./usage-meter"

const value = (n: number | undefined) => (n === undefined ? "—" : formatNumber(n))

/** IT ko‘rsatkichlari (IT bosh sahifasi va /infrastructure uchun). */
export function InfrastructureStats() {
  const t = useT()
  const { data, isPending } = useInfrastructureOverview()
  const servers = data ? Object.values(data.servers).reduce((sum, n) => sum + n, 0) : undefined
  const issues = data ? data.servers.offline + data.servers.warning : undefined
  const certificates = data ? data.sslExpiringSoon + data.domainsExpiringSoon : undefined

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard
        label={t("pages.dashboard.stats.servers")}
        value={value(servers)}
        hint={t("pages.dashboard.stats.serversOnline", { count: data?.servers.online ?? 0 })}
        icon={ServerIcon}
        loading={isPending}
        href={paths.servers}
      />
      <StatCard
        label={t("pages.dashboard.stats.serverIssues")}
        value={value(issues)}
        hint={t("pages.dashboard.stats.serverIssuesHint")}
        icon={ServerCrashIcon}
        tone={issues ? "danger" : "success"}
        loading={isPending}
        href={paths.servers}
      />
      <StatCard
        label={t("pages.dashboard.stats.sslExpiring")}
        value={value(certificates)}
        hint={t("pages.dashboard.stats.sslExpiringHint", { dns: data?.dnsErrors ?? 0 })}
        icon={ShieldAlertIcon}
        tone="warning"
        loading={isPending}
        href={`${paths.domains()}?expiring=1`}
      />
      <StatCard
        label={t("pages.dashboard.stats.openTasks")}
        value={value(data?.openTasks)}
        hint={t("pages.dashboard.stats.openTasksHint")}
        icon={ListTodoIcon}
        tone="info"
        loading={isPending}
        href={paths.tasks}
      />
    </div>
  )
}

function SectionHeader({ title, description, href }: { title: string; description: string; href: string }) {
  const t = useT()
  return (
    <CardHeader className="flex flex-row items-start justify-between gap-4">
      <div className="space-y-1.5">
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </div>
      <Button asChild variant="ghost" size="sm" className="shrink-0">
        <Link href={href}>
          {t("infrastructure.overview.viewAll")}
          <ArrowRightIcon />
        </Link>
      </Button>
    </CardHeader>
  )
}

export function InfrastructureOverview() {
  const t = useT()
  const servers = useServers({ pageSize: 50, sortBy: "name" })
  const expiring = useDomains({ expiringWithinDays: 30, sortBy: "expiresAt", pageSize: 6 })
  const tasks = useItTasks({ pageSize: 100 })
  const openTasks = (tasks.data?.items ?? []).filter((task) => task.status !== "done").slice(0, 5)

  return (
    <div className="space-y-6">
      <InfrastructureStats />

      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold">{t("infrastructure.overview.serversTitle")}</h2>
          <p className="text-sm text-muted-foreground">{t("infrastructure.overview.serversDescription")}</p>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {servers.isPending
            ? Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-44 rounded-xl" />)
            : servers.data?.items.map((server) => (
                <Link
                  key={server._id}
                  href={paths.server(server._id)}
                  className="group min-w-0 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2"
                >
                  <Card className="h-full gap-4 py-5 transition-colors group-hover:border-primary/40 group-hover:bg-accent/40">
                    <CardContent className="space-y-4 px-5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate font-mono font-semibold">{server.name}</p>
                          <p className="truncate text-xs text-muted-foreground">
                            {server.provider} · {server.location}
                          </p>
                          <p className="font-mono text-xs text-muted-foreground">{server.ipAddress}</p>
                        </div>
                        <ServerStatusBadge status={server.status} />
                      </div>
                      <div className="space-y-2">
                        <UsageMeter label={t("infrastructure.usage.cpu")} value={server.usage.cpu} />
                        <UsageMeter label={t("infrastructure.usage.ram")} value={server.usage.ram} />
                        <UsageMeter label={t("infrastructure.usage.disk")} value={server.usage.disk} />
                      </div>
                      <p className="flex justify-between text-xs text-muted-foreground">
                        <span>{t("infrastructure.overview.centersOnServer", { count: server.centerCount })}</span>
                        <span>{server.status === "offline" ? "—" : formatDuration(server.uptimeSeconds)}</span>
                      </p>
                    </CardContent>
                  </Card>
                </Link>
              ))}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card>
          <SectionHeader
            title={t("infrastructure.overview.expiringTitle")}
            description={t("infrastructure.overview.expiringDescription")}
            href={`${paths.domains()}?expiring=1`}
          />
          <CardContent>
            {expiring.isPending ? (
              <Skeleton className="h-40" />
            ) : !expiring.data?.items.length ? (
              <EmptyState icon={CircleCheckIcon} title={t("infrastructure.overview.expiringEmpty")} className="p-4 md:p-6" />
            ) : (
              <ul className="divide-y">
                {expiring.data.items.map((domain) => (
                  <li key={domain._id} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="truncate font-mono text-sm font-medium">{domain.name}</p>
                      <p className="truncate text-xs text-muted-foreground">{domain.centerName}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <DomainHealthBadge health={getDomainHealth(domain)} />
                      <SslStatusBadge status={domain.ssl.status} />
                      <span className="text-xs whitespace-nowrap text-muted-foreground">
                        {formatRelativeDays(domain.ssl.expiresAt < domain.expiresAt ? domain.ssl.expiresAt : domain.expiresAt)}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <SectionHeader
            title={t("infrastructure.overview.tasksTitle")}
            description={t("infrastructure.overview.tasksDescription")}
            href={paths.tasks}
          />
          <CardContent>
            {tasks.isPending ? (
              <Skeleton className="h-40" />
            ) : !openTasks.length ? (
              <EmptyState icon={CircleCheckIcon} title={t("infrastructure.overview.tasksEmpty")} className="p-4 md:p-6" />
            ) : (
              <ul className="divide-y">
                {openTasks.map((task) => (
                  <li key={task._id} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                    <div className="min-w-0 space-y-1">
                      <p className="text-sm font-medium text-pretty">{task.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {t(`enums.taskStatus.${task.status}`)}
                        {task.dueDate && ` · ${formatRelativeDays(task.dueDate)}`}
                      </p>
                    </div>
                    <TaskTypeBadge type={task.type} />
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

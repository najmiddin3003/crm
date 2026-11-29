"use client"

import { MinusIcon, PlusIcon } from "lucide-react"
import { useCallback, useState } from "react"

import { useT } from "@/i18n/client"
import { Can } from "@/modules/auth/components/can"
import { PageHeader } from "@/shared/components/page-header"
import { pickEnum, useQueryState } from "@/shared/hooks/use-query-state"
import { Button } from "@/shared/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/ui/tabs"

import { CancelTransactionDialog } from "../components/cancel-transaction-dialog"
import { FinanceOverview } from "../components/finance-overview"
import { FinanceReports } from "../components/finance-reports"
import { TransactionFormDialog, type TransactionDialogMode } from "../components/transaction-form-dialog"
import { TransactionsPanel } from "../components/transactions-panel"
import type { Transaction } from "../types"

const TABS = ["overview", "transactions", "reports"] as const
type FinanceTab = (typeof TABS)[number]

/** Tab almashganda boshqa tablarning URL parametrlari tozalanadi. */
const TAB_PARAMS = ["search", "type", "category", "method", "status", "period", "sort", "order", "size", "months"]

type DialogState =
  | { kind: "form"; mode: TransactionDialogMode; key: number }
  | { kind: "cancel"; transaction: Transaction; key: number }
  | null

/** Direktor: g‘azna va moliya. Kirim/chiqim yozuvlari o‘chirilmaydi — faqat sabab bilan bekor qilinadi. */
export function FinanceView() {
  const t = useT()
  const { get, set } = useQueryState()
  const tab: FinanceTab = pickEnum(get("tab"), TABS) ?? "overview"
  const [dialog, setDialog] = useState<DialogState>(null)

  const changeTab = (next: string) =>
    set({ tab: next === "overview" ? undefined : next, ...Object.fromEntries(TAB_PARAMS.map((key) => [key, undefined])) })

  const openForm = useCallback((mode: TransactionDialogMode) => setDialog({ kind: "form", mode, key: Date.now() }), [])
  const onEdit = useCallback((transaction: Transaction) => openForm({ kind: "edit", transaction }), [openForm])
  const onCancel = useCallback(
    (transaction: Transaction) => setDialog({ kind: "cancel", transaction, key: Date.now() }),
    []
  )
  const close = (open: boolean) => {
    if (!open) setDialog(null)
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("finance.title")}
        description={t("finance.description")}
        actions={
          <Can permission="finance:manage">
            <Button variant="outline" onClick={() => openForm({ kind: "create", type: "expense" })}>
              <MinusIcon />
              <span className="sm:hidden">{t("finance.actions.addExpense")}</span>
              <span className="hidden sm:inline">{t("finance.actions.addExpenseFull")}</span>
            </Button>
            <Button onClick={() => openForm({ kind: "create", type: "income" })}>
              <PlusIcon />
              <span className="sm:hidden">{t("finance.actions.addIncome")}</span>
              <span className="hidden sm:inline">{t("finance.actions.addIncomeFull")}</span>
            </Button>
          </Can>
        }
      />

      <Tabs value={tab} onValueChange={changeTab} className="gap-6">
        <TabsList>
          {TABS.map((value) => (
            <TabsTrigger key={value} value={value}>
              {t(`finance.tabs.${value}`)}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="overview">
          <FinanceOverview onShowAll={() => changeTab("transactions")} />
        </TabsContent>
        <TabsContent value="transactions">
          <TransactionsPanel onEdit={onEdit} onCancel={onCancel} />
        </TabsContent>
        <TabsContent value="reports">
          <FinanceReports />
        </TabsContent>
      </Tabs>

      {dialog?.kind === "form" && (
        <TransactionFormDialog key={dialog.key} mode={dialog.mode} open onOpenChange={close} />
      )}
      {dialog?.kind === "cancel" && (
        <CancelTransactionDialog key={dialog.key} transaction={dialog.transaction} open onOpenChange={close} />
      )}
    </div>
  )
}

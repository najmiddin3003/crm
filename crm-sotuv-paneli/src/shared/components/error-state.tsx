"use client"

import { RefreshCwIcon, TriangleAlertIcon } from "lucide-react"

import { useT } from "@/i18n/client"
import { useErrorMessage } from "@/shared/hooks/use-error-message"
import { Button } from "@/shared/ui/button"

import { EmptyState } from "./empty-state"

interface ErrorStateProps {
  error: unknown
  onRetry?: () => void
  className?: string
}

/** Ma’lumot yuklanmaganda: xato matni (kod bo‘yicha) va "Qayta urinish" tugmasi. */
export function ErrorState({ error, onRetry, className }: ErrorStateProps) {
  const t = useT()
  const errorMessage = useErrorMessage()
  return (
    <EmptyState
      icon={TriangleAlertIcon}
      title={t("common.states.error")}
      description={errorMessage(error)}
      className={className}
      action={
        onRetry && (
          <Button variant="outline" size="sm" onClick={onRetry}>
            <RefreshCwIcon />
            {t("common.actions.retry")}
          </Button>
        )
      }
    />
  )
}

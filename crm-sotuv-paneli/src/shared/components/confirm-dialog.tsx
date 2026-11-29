"use client"

import type { ReactNode } from "react"

import { useT } from "@/i18n/client"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/shared/ui/alert-dialog"
import { Button } from "@/shared/ui/button"
import { Spinner } from "@/shared/ui/spinner"

interface ConfirmDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
  title?: string
  description?: ReactNode
  confirmLabel?: string
  /** Qaytarib bo‘lmaydigan yoki xavfli amal (masalan, noaktiv qilish, o‘chirish). */
  destructive?: boolean
  /** So‘rov ketayotganda — tugma bloklanadi va oyna yopilmaydi. */
  pending?: boolean
}

/**
 * Muhim amallardan oldin tasdiqlash. Oyna `onConfirm` dan keyin avtomatik yopilmaydi —
 * chaqiruvchi so‘rov tugagach `onOpenChange(false)` qiladi (xato bo‘lsa oyna ochiq qoladi).
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  onConfirm,
  title,
  description,
  confirmLabel,
  destructive = false,
  pending = false,
}: ConfirmDialogProps) {
  const t = useT()
  return (
    <AlertDialog open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title ?? t("common.confirm.title")}</AlertDialogTitle>
          {description && <AlertDialogDescription>{description}</AlertDialogDescription>}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>{t("common.confirm.cancel")}</AlertDialogCancel>
          <Button variant={destructive ? "destructive" : "default"} disabled={pending} onClick={onConfirm}>
            {pending && <Spinner />}
            {confirmLabel ?? t("common.confirm.confirm")}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

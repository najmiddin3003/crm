"use client"

import { CheckIcon, CopyIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { useT } from "@/i18n/client"
import { Button } from "@/shared/ui/button"

/** Qiymatni (IP, domen) bir bosishda nusxalash. */
export function CopyButton({ value, label }: { value: string; label?: string }) {
  const t = useT()
  const [copied, setCopied] = useState(false)
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-xs"
      className="text-muted-foreground"
      aria-label={`${t("centers.detail.fields.copy")}${label ? `: ${label}` : ""}`}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value)
          setCopied(true)
          toast.success(t("centers.detail.fields.copied"))
          setTimeout(() => setCopied(false), 1500)
        } catch {
          // Brauzer clipboard'ga ruxsat bermasa — jim o‘tamiz.
        }
      }}
    >
      {copied ? <CheckIcon /> : <CopyIcon />}
    </Button>
  )
}

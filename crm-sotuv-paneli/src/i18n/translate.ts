import { defaultLocale, type Locale } from "./config"
import { getMessages, type Messages } from "./messages"

/** Lug‘atdagi barcha kalitlar: "common.actions.save" | "common.theme.dark" | ... */
type Paths<T> = {
  [K in keyof T & string]: T[K] extends string ? K : `${K}.${Paths<T[K]>}`
}[keyof T & string]

export type MessageKey = Paths<Messages>

/** Matn ichidagi {nom} o‘rinbosarlari uchun qiymatlar. */
export type MessageValues = Record<string, string | number>

export type Translator = (key: MessageKey, values?: MessageValues) => string

function lookup(messages: Messages, key: string): string | undefined {
  let node: unknown = messages
  for (const part of key.split(".")) {
    if (typeof node !== "object" || node === null) return undefined
    node = (node as Record<string, unknown>)[part]
  }
  return typeof node === "string" ? node : undefined
}

function interpolate(template: string, values?: MessageValues): string {
  if (!values) return template
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in values ? String(values[name]) : match
  )
}

export function createTranslator(locale: Locale = defaultLocale): Translator {
  const messages = getMessages(locale)
  return (key, values) => {
    const template = lookup(messages, key)
    if (template === undefined) {
      if (process.env.NODE_ENV !== "production") {
        console.warn(`[i18n] Tarjima topilmadi: "${key}" (${locale})`)
      }
      return key
    }
    return interpolate(template, values)
  }
}

import type { Locale } from "./config"
import { uz } from "./locales/uz"

/** Literal satr tiplarini oddiy `string` ga aylantiradi — boshqa tillar boshqa matn bera olishi uchun. */
type Widen<T> = { [K in keyof T]: T[K] extends string ? string : Widen<T[K]> }

/** Har bir til lug‘ati shu tuzilmaga mos bo‘lishi shart. */
export type Messages = Widen<typeof uz>

const dictionaries: Record<Locale, Messages> = {
  uz,
}

export function getMessages(locale: Locale): Messages {
  return dictionaries[locale]
}

/**
 * i18n kirish nuqtasi.
 *
 * - Server komponentlarda: `const t = getT()`
 * - Client komponentlarda: `const t = useT()` (`@/i18n/client` dan)
 *
 * Hozircha til doim `defaultLocale`. Keyinchalik til tanlash qo‘shilganda
 * (masalan, next-intl yoki cookie orqali) faqat shu ikki funksiya o‘zgaradi —
 * komponentlardagi `t("...")` chaqiruvlari o‘zgarmaydi.
 */
import { defaultLocale, intlLocale, type Locale } from "./config"
import { createTranslator, type Translator } from "./translate"

export { defaultLocale, htmlLang, intlLocale, locales, type Locale } from "./config"
export type { MessageKey, MessageValues, Translator } from "./translate"

export function getT(locale: Locale = defaultLocale): Translator {
  return createTranslator(locale)
}

/** Intl formatlash uchun joriy til tegi. */
export function getIntlLocale(locale: Locale = defaultLocale): string {
  return intlLocale[locale]
}

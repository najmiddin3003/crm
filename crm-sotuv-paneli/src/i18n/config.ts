/**
 * Til sozlamalari. Hozircha faqat o'zbek (lotin) tili.
 * Yangi til qo'shish: `locales` ga kod qo'shing, `locales/<kod>/` papkasini yarating
 * (`Messages` tipiga mos — TypeScript yetishmayotgan kalitlarni ko'rsatadi)
 * va `messages.ts` dagi ro'yxatga ulang.
 */
export const locales = ["uz"] as const

export type Locale = (typeof locales)[number]

export const defaultLocale: Locale = "uz"

/** <html lang="..."> uchun. */
export const htmlLang: Record<Locale, string> = {
  uz: "uz-Latn",
}

/** Intl (sana, son, valyuta formatlash) uchun BCP 47 teglari. */
export const intlLocale: Record<Locale, string> = {
  uz: "uz-Latn-UZ",
}

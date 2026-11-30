/**
 * Matn bilan ishlash — panel bilan bir xil natija berishi uchun
 * (crm-sotuv-paneli/src/shared/lib/strings.ts, services/mock/utils.ts).
 */

const APOSTROPHES = "'‘’ʻʼ`´"

/**
 * Qidiruv: katta-kichik harf farqsiz, turli apostroflar bir xil ("o'quv" = "o‘quv").
 * Foydalanuvchi matni regex sifatida emas, oddiy matn sifatida izlanadi.
 */
export function searchRegex(search: string): RegExp {
  const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  return new RegExp(escaped.replace(new RegExp(`[${APOSTROPHES}]`, "g"), `[${APOSTROPHES}]`), "i")
}

/** O'zbek alifbosi tartibi: ... Z, O‘, G‘, Sh, Ch (MongoDB'da "uz" saralash yo'q). */
export const uzCollator = new Intl.Collator("uz")

/** O'zbekcha telefon → "+998 XX XXX XX XX". Noto'g'ri bo'lsa — null. */
export function normalizeUzPhone(value: string): string | null {
  let digits = value.replace(/\D/g, "")
  if (digits.length === 9) digits = `998${digits}`
  if (digits.length !== 12 || !digits.startsWith("998")) return null
  return `+998 ${digits.slice(3, 5)} ${digits.slice(5, 8)} ${digits.slice(8, 10)} ${digits.slice(10, 12)}`
}

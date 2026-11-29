/** "Sardor Aliyev" → "SA" (avatar uchun). */
export function getInitials(fullName: string): string {
  return fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toLocaleUpperCase("uz"))
    .join("")
}

/**
 * Qidiruv uchun matnni normallashtiradi: kichik harf, turli apostroflar (‘ ’ ʻ ʼ `)
 * bitta ' ga — "o'quv" bilan "o‘quv" bir xil topiladi.
 */
export function normalizeText(value: string): string {
  return value
    .toLocaleLowerCase("uz")
    .replace(/[‘’ʻʼ`´]/g, "'")
    .trim()
}

export function matchesSearch(search: string | undefined, ...fields: (string | null | undefined)[]) {
  if (!search?.trim()) return true
  const query = normalizeText(search)
  return fields.some((field) => field && normalizeText(field).includes(query))
}

/**
 * O‘zbekiston telefon raqamini "+998 XX XXX XX XX" ko‘rinishiga keltiradi.
 * Qabul qilinadi: "+998901234567", "998 90 123 45 67", "90 123 45 67". Noto‘g‘ri bo‘lsa — null.
 */
export function normalizeUzPhone(value: string): string | null {
  let digits = value.replace(/\D/g, "")
  if (digits.length === 9) digits = `998${digits}`
  if (digits.length !== 12 || !digits.startsWith("998")) return null
  return `+998 ${digits.slice(3, 5)} ${digits.slice(5, 8)} ${digits.slice(8, 10)} ${digits.slice(10, 12)}`
}

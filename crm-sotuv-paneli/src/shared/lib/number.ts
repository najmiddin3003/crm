/**
 * Son, summa va davomiylikni formatlash — brauzer Intl ma’lumotlariga bog‘liq emas,
 * server va brauzerda bir xil natija beradi.
 */
import { getT, type Translator } from "@/i18n"

/** Bo‘linmaydigan bo‘sh joy — "12 500 000" qatorga bo‘linib ketmasligi uchun. */
const NBSP = " "
const defaultT = getT()

/** 12500000 → "12 500 000", 12.5 → "12,5" */
export function formatNumber(value: number, fractionDigits = 0): string {
  const fixed = Math.abs(value).toFixed(fractionDigits)
  const [integer, fraction] = fixed.split(".")
  const grouped = integer.replace(/\B(?=(\d{3})+(?!\d))/g, NBSP)
  const sign = value < 0 ? "−" : ""
  return sign + grouped + (fraction && Number(fraction) !== 0 ? `,${fraction.replace(/0+$/, "")}` : "")
}

/** 12500000 → "12 500 000 so‘m" */
export function formatMoney(amount: number, t: Translator = defaultT): string {
  return `${formatNumber(Math.round(amount))}${NBSP}${t("common.currency.uzs")}`
}

/** Grafik va kartalar uchun qisqa ko‘rinish: "12,5 mln so‘m", "1,2 mlrd so‘m", "450 ming so‘m". */
export function formatCompactMoney(amount: number, withCurrency = true, t: Translator = defaultT): string {
  const abs = Math.abs(amount)
  let text: string
  if (abs >= 1e9) text = `${formatNumber(amount / 1e9, 1)}${NBSP}${t("common.currency.billion")}`
  else if (abs >= 1e6) text = `${formatNumber(amount / 1e6, 1)}${NBSP}${t("common.currency.million")}`
  else if (abs >= 1e3) text = `${formatNumber(amount / 1e3, 0)}${NBSP}${t("common.currency.thousand")}`
  else text = formatNumber(amount)
  return withCurrency ? `${text}${NBSP}${t("common.currency.uzs")}` : text
}

/** 73.4 → "73%" */
export function formatPercent(value: number, fractionDigits = 0): string {
  return `${formatNumber(value, fractionDigits)}%`
}

/** Sekundlarni o‘qiladigan ko‘rinishga: "12 kun 4 soat", "3 soat 12 daqiqa", "45 daqiqa". */
export function formatDuration(totalSeconds: number, t: Translator = defaultT): string {
  const days = Math.floor(totalSeconds / 86_400)
  const hours = Math.floor((totalSeconds % 86_400) / 3_600)
  const minutes = Math.floor((totalSeconds % 3_600) / 60)
  const unit = (count: number, key: "day" | "hour" | "minute") => `${count}${NBSP}${t(`common.units.${key}`)}`
  if (days > 0) return hours > 0 ? `${unit(days, "day")} ${unit(hours, "hour")}` : unit(days, "day")
  if (hours > 0) return minutes > 0 ? `${unit(hours, "hour")} ${unit(minutes, "minute")}` : unit(hours, "hour")
  return unit(minutes, "minute")
}

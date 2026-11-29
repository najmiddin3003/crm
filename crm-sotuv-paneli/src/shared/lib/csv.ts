/**
 * CSV yaratish va yuklab olish (Excel'da ochiladi).
 *
 * - Ajratgich ";" — O‘zbekiston/Rossiya hududiy sozlamalaridagi Excel shuni kutadi.
 * - UTF-8 BOM — Excel o‘zbekcha harflarni (o‘, g‘) to‘g‘ri ko‘rsatishi uchun.
 * - CSV/Formula injection himoyasi: "=", "+", "-", "@" bilan boshlanadigan qiymatlar
 *   oldiga "'" qo‘yiladi — Excel ularni formula sifatida bajarmaydi (faqat matn qiymatlar uchun;
 *   manfiy son — masalan, "-1500000" yoki "-12,5" — o‘zgarishsiz qoladi).
 */
const SEPARATOR = ";"
const FORMULA_START = /^[=+\-@\t\r]/
/** Faqat raqamlar (ishora va kasr bilan) — xavfsiz, himoya qo‘shilmaydi. */
const PLAIN_NUMBER = /^-?\d+([.,]\d+)?$/

function escapeCell(value: string | number | null | undefined): string {
  let text = value === null || value === undefined ? "" : String(value)
  // Sof son (masalan, manfiy foyda -1500000 yoki "-12,5") formula bo‘la olmaydi — Excel uni son sifatida o‘qishi kerak.
  if (typeof value !== "number" && !PLAIN_NUMBER.test(text) && FORMULA_START.test(text)) text = `'${text}`
  return `"${text.replace(/"/g, '""')}"`
}

export function toCsv(rows: (string | number | null | undefined)[][]): string {
  return rows.map((row) => row.map(escapeCell).join(SEPARATOR)).join("\r\n")
}

export function downloadCsv(fileName: string, rows: (string | number | null | undefined)[][]) {
  const blob = new Blob(["﻿", toCsv(rows)], { type: "text/csv;charset=utf-8" })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = fileName.endsWith(".csv") ? fileName : `${fileName}.csv`
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Asosiy menyu bo‘limlari. */
export const nav = {
  dashboard: {
    label: "Bosh sahifa",
    description: "Umumiy ko‘rsatkichlar va ogohlantirishlar",
  },
  centers: {
    label: "O‘quv markazlari",
    description: "Ulangan markazlar, ularning holati va xizmat muddati",
  },
  sales: {
    label: "Sotuv",
    description: "Lidlar va sotuv voronkasi",
  },
  infrastructure: {
    label: "Serverlar va domenlar",
    description: "VPS, monitoring, domen va SSL sertifikatlar",
  },
  finance: {
    label: "Moliya",
    description: "G‘azna, tushum, daromad va hisobotlar",
  },
  users: {
    label: "Xodimlar",
    description: "Panel foydalanuvchilari va ularning rollari",
  },
  settings: {
    label: "Sozlamalar",
    description: "Telegram bot va texnik sozlamalar",
  },
} as const

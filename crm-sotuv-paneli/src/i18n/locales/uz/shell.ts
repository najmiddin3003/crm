/** Panel qobig‘i: yon menyu, sahifa yo‘li, tezkor qidiruv. */
export const shell = {
  sidebar: {
    groups: {
      main: "Asosiy",
      management: "Boshqaruv",
      system: "Tizim",
    },
  },
  breadcrumb: {
    new: "Yangi",
    edit: "Tahrirlash",
    details: "Batafsil",
    segments: {
      servers: "Serverlar",
      domains: "Domenlar va SSL",
      tasks: "Vazifalar",
      leads: "Lidlar",
    },
  },
  search: {
    button: "Qidirish…",
    placeholder: "Bo‘lim yoki markaz nomini yozing…",
    empty: "Hech narsa topilmadi",
    searching: "Qidirilmoqda…",
    groups: {
      navigation: "Bo‘limlar",
      centers: "O‘quv markazlari",
      theme: "Mavzu",
    },
  },
} as const

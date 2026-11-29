export const auth = {
  login: {
    title: "Tizimga kirish",
    subtitle: "Panelga kirish uchun ish email’ingiz va parolingizni kiriting",
    email: "Email",
    emailPlaceholder: "ism@kompaniya.uz",
    password: "Parol",
    showPassword: "Parolni ko‘rsatish",
    hidePassword: "Parolni yashirish",
    submit: "Kirish",
    submitting: "Kirilmoqda…",
  },
  validation: {
    emailRequired: "Email kiriting",
    emailInvalid: "Email noto‘g‘ri kiritilgan",
    passwordRequired: "Parol kiriting",
  },
  errors: {
    invalidCredentials: "Email yoki parol noto‘g‘ri",
    blocked: "Hisobingiz bloklangan. Bosh direktorga murojaat qiling",
  },
  demo: {
    title: "Demo hisoblar",
    description: "Bir bosishda istalgan rol bilan kiring. Barcha demo hisoblar paroli: {password}",
  },
  brand: {
    headline: "O‘quv markazlarini bitta joydan boshqaring",
    description:
      "Ulangan markazlar, ularning domen, server va xizmat muddatlari — barchasi bitta panelda. Ichki CRM ma’lumotlari bu yerda ko‘rinmaydi.",
    features: {
      centers: "Markazlar va xizmat muddatlari nazorati",
      monitoring: "Server, domen, SSL va CRM holati monitoringi",
      sales: "Sotuv voronkasi va moliyaviy hisobotlar",
    },
    footer: "Faqat vakolatli xodimlar uchun",
  },
  session: {
    loading: "Sessiya tekshirilmoqda…",
    logout: "Chiqish",
    loggingOut: "Chiqilmoqda…",
    account: "Hisob",
  },
} as const

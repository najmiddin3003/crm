import type { Metadata } from "next"
import { Inter, JetBrains_Mono } from "next/font/google"

import { defaultLocale, getT, htmlLang } from "@/i18n"
import { AppProviders } from "@/providers/app-providers"
import { themeScript } from "@/shared/theme"

import "./globals.css"

// Kirill subset'i keyinchalik rus tili qo‘shilganda kerak bo‘ladi.
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin", "latin-ext", "cyrillic"],
  display: "swap",
})

// IP manzillar, domenlar va texnik qiymatlar uchun.
const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin", "cyrillic"],
  display: "swap",
})

const t = getT()

export const metadata: Metadata = {
  title: {
    default: t("common.appName"),
    template: `%s · ${t("common.appName")}`,
  },
  description: t("common.appDescription"),
  // Ichki boshqaruv paneli — qidiruv tizimlarida ko‘rinmasligi kerak.
  robots: { index: false, follow: false },
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang={htmlLang[defaultLocale]}
      className={`${inter.variable} ${jetbrainsMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        {/* Mavzuni birinchi chizishdan oldin qo‘yadi — oq/qora "miltillash" bo‘lmaydi. */}
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-full bg-background font-sans text-foreground">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  )
}

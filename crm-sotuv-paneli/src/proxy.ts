/**
 * Next.js Proxy (avvalgi nomi — Middleware): sahifaga kirishni oldindan tekshirish.
 *
 * - Tizimga kirmagan → /login?next=<so‘ralgan sahifa>
 * - Kirgan foydalanuvchi /login ga kirsa → bosh sahifa
 * - Roli bu bo‘limga ruxsat bermasa → /forbidden (manzil o‘zgarmaydi, rewrite)
 *
 * Bu "optimistik" tekshiruv — foydalanuvchi tajribasi uchun. Sahifa ichida ham
 * (SessionGate) va eng muhimi backend API'da ham ruxsat qayta tekshiriladi.
 */
import { NextResponse, type NextRequest } from "next/server"

import { canAccessPath, getHomePath, isPublicPath, ROUTES } from "@/config/routes"
import { readProxySession } from "@/modules/auth/proxy-session"

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl
  const session = readProxySession(request)

  if (pathname === ROUTES.home) {
    return NextResponse.redirect(new URL(session ? getHomePath() : ROUTES.login, request.url))
  }

  if (isPublicPath(pathname)) {
    return session ? NextResponse.redirect(new URL(getHomePath(), request.url)) : NextResponse.next()
  }

  if (!session) {
    const loginUrl = new URL(ROUTES.login, request.url)
    loginUrl.searchParams.set("next", pathname + search)
    return NextResponse.redirect(loginUrl)
  }

  if (!canAccessPath(session.permissions, pathname)) {
    return NextResponse.rewrite(new URL(ROUTES.forbidden, request.url))
  }

  return NextResponse.next()
}

export const config = {
  // Statik fayllar, rasmlar va `/api` (backendga uzatiladi, ruxsatni o‘zi tekshiradi) uchun proxy ishlamaydi.
  matcher: ["/((?!api/|_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|gif|svg|ico|webp)$).*)"],
}

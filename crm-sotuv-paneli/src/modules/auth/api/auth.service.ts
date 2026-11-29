import type { SessionUser } from "../types"

export interface LoginInput {
  email: string
  password: string
}

/**
 * Autentifikatsiya shartnomasi.
 *
 * Xatolar:
 * - login: email/parol noto‘g‘ri → `unauthorized`; hisob bloklangan → `forbidden`
 * - getSession: sessiya yo‘q yoki tugagan → `null` (xato emas)
 *
 * Real backend: login httpOnly cookie o‘rnatadi, getSession — `GET /auth/me`,
 * logout — cookie'ni bekor qiladi. Parol frontendda saqlanmaydi.
 */
export interface AuthService {
  login(input: LoginInput): Promise<SessionUser>
  logout(): Promise<void>
  getSession(): Promise<SessionUser | null>
}

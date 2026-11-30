/** Test uchun HTTP mijoz: JSON so'rov, sessiya cookie'si bilan. */
import { DEMO_PASSWORD } from "../../src/db/seed.ts"

export interface Reply<T = Record<string, unknown>> {
  status: number
  body: T
  token: string | null
  setCookie: string[]
  headers: Headers
}

export function apiClient(baseUrl: string) {
  async function call<T = Record<string, unknown>>(
    method: string,
    path: string,
    options: { body?: unknown; token?: string | null } = {}
  ): Promise<Reply<T>> {
    const headers: Record<string, string> = {}
    if (options.body !== undefined) headers["Content-Type"] = "application/json"
    if (options.token) headers.Cookie = `crm_session=${options.token}`
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    })
    const text = await response.text()
    const setCookie = response.headers.getSetCookie()
    const token = setCookie.map((line) => /^crm_session=([^;]*)/.exec(line)?.[1]).find((value) => value !== undefined)
    return {
      status: response.status,
      body: (text ? JSON.parse(text) : null) as T,
      token: token ?? null,
      setCookie,
      headers: response.headers,
    }
  }

  /** Kirib, sessiya tokenini qaytaradi. */
  async function loginAs(email: string, password = DEMO_PASSWORD): Promise<string> {
    const reply = await call("POST", "/api/auth/login", { body: { email, password } })
    if (reply.status !== 200 || !reply.token) throw new Error(`${email}: login ${reply.status}`)
    return reply.token
  }

  return { call, loginAs }
}

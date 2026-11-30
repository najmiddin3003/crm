/**
 * Tashqi tekshiruvlar: CRM sayti javob beradimi, SSL sertifikat muddati, DNS yozuvi.
 * Fon ishlariga tashqaridan beriladi — testlarda soxta natijalar, tarmoqqa chiqilmaydi.
 *
 * `null` — natijani aniqlab bo'lmadi (masalan, DNS server javob bermadi): bunday holatda
 * bazadagi qiymat o'zgartirilmaydi.
 */
import { Resolver } from "node:dns/promises"
import { connect } from "node:tls"

export interface HttpProbeResult {
  status: number
  ms: number
}

export interface TlsProbeResult {
  validTo: Date
  issuer: string
}

export interface Probes {
  /** `null` — javob kelmadi (ulanib bo'lmadi, vaqt tugadi). */
  http(url: string): Promise<HttpProbeResult | null>
  /** `null` — 443-portga ulanib bo'lmadi yoki sertifikat yo'q. */
  tls(host: string): Promise<TlsProbeResult | null>
  /** `ok` — A/AAAA yozuvi bor, `error` — domen topilmadi, `null` — aniqlab bo'lmadi. */
  dns(host: string): Promise<"ok" | "error" | null>
}

const DEFAULT_TIMEOUT_MS = 10_000

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)

export function createProbes(options: { timeoutMs?: number } = {}): Probes {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS

  return {
    async http(url) {
      const started = performance.now()
      try {
        const response = await fetch(url, {
          redirect: "manual",
          signal: AbortSignal.timeout(timeoutMs),
          headers: { "User-Agent": "crm-monitor" },
        })
        await response.body?.cancel()
        return { status: response.status, ms: Math.round(performance.now() - started) }
      } catch {
        return null
      }
    },

    tls(host) {
      return new Promise((resolve) => {
        // Muddati o'tgan sertifikatni ham o'qish kerak — shuning uchun rad etilmaydi.
        const socket = connect({ host, port: 443, servername: host, rejectUnauthorized: false, timeout: timeoutMs })
        const done = (result: TlsProbeResult | null) => {
          socket.destroy()
          resolve(result)
        }
        socket.once("secureConnect", () => {
          const cert = socket.getPeerCertificate()
          const validTo = cert?.valid_to ? new Date(cert.valid_to) : null
          if (!validTo || Number.isNaN(validTo.getTime())) return done(null)
          const issuer = first(cert.issuer?.O) ?? first(cert.issuer?.CN) ?? "—"
          done({ validTo, issuer: issuer.slice(0, 120) })
        })
        socket.once("timeout", () => done(null))
        socket.once("error", () => done(null))
      })
    },

    async dns(host) {
      const resolver = new Resolver({ timeout: timeoutMs, tries: 2 })
      const lookup = async (resolve: (name: string) => Promise<string[]>) => {
        try {
          return (await resolve(host)).length > 0 ? "found" : "missing"
        } catch (error) {
          const code = (error as { code?: unknown }).code
          return code === "ENOTFOUND" || code === "ENODATA" ? "missing" : "unknown"
        }
      }
      const v4 = await lookup((name) => resolver.resolve4(name))
      if (v4 === "found") return "ok"
      const v6 = await lookup((name) => resolver.resolve6(name))
      if (v6 === "found") return "ok"
      return v4 === "missing" && v6 === "missing" ? "error" : null
    },
  }
}

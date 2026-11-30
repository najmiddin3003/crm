/**
 * Tashqi tekshiruvlar: CRM sayti javob beradimi, SSL sertifikat muddati, DNS yozuvi.
 * Fon ishlariga tashqaridan beriladi — testlarda soxta natijalar, tarmoqqa chiqilmaydi.
 *
 * `null` — natijani aniqlab bo'lmadi (masalan, DNS server javob bermadi): bunday holatda
 * bazadagi qiymat o'zgartirilmaydi.
 *
 * Ichki tarmoqqa ulanilmaydi (SSRF himoyasi): domen nomi 127.0.0.1, 10.x, 169.254.x (bulut
 * metadata) kabi manzilga ko'rsatsa — "javob yo'q". Manzil ulanish paytida tekshiriladi (`lookup`),
 * shuning uchun DNS javobini almashtirib (DNS rebinding) ham aylanib o'tib bo'lmaydi.
 */
import { lookup as dnsLookup, type LookupAddress, type LookupOptions } from "node:dns"
import { Resolver } from "node:dns/promises"
import { request as httpRequest } from "node:http"
import { request as httpsRequest } from "node:https"
import { BlockList, isIP } from "node:net"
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

/** Ommaviy bo'lmagan manzillar: loopback, xususiy, link-local, CGNAT, multicast va h.k. */
const PRIVATE_NETWORKS = new BlockList()
for (const [network, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
] as const) {
  PRIVATE_NETWORKS.addSubnet(network, prefix, "ipv4")
}
PRIVATE_NETWORKS.addAddress("::", "ipv6")
PRIVATE_NETWORKS.addAddress("::1", "ipv6")
PRIVATE_NETWORKS.addSubnet("fc00::", 7, "ipv6")
PRIVATE_NETWORKS.addSubnet("fe80::", 10, "ipv6")
PRIVATE_NETWORKS.addSubnet("ff00::", 8, "ipv6")

export function isPrivateAddress(address: string): boolean {
  const family = isIP(address)
  if (family === 0) return false
  // ::ffff:127.0.0.1 kabi IPv6 ichidagi IPv4 ham tekshiriladi.
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(address)?.[1]
  if (mapped) return PRIVATE_NETWORKS.check(mapped, "ipv4")
  return PRIVATE_NETWORKS.check(address, family === 6 ? "ipv6" : "ipv4")
}

type LookupCallback = (error: NodeJS.ErrnoException | null, address: string | LookupAddress[], family?: number) => void

/** `dns.lookup` o'rnida: faqat ommaviy manzillar qaytadi, qolgani — ulanish xatosi. */
function publicLookup(hostname: string, options: LookupOptions, callback: LookupCallback): void {
  dnsLookup(hostname, { ...options, all: true }, (error, addresses) => {
    if (error) return callback(error, [])
    const allowed = addresses.filter((item) => !isPrivateAddress(item.address))
    if (allowed.length === 0) {
      return callback(Object.assign(new Error("Ichki tarmoq manzili"), { code: "EPRIVATE" }), [])
    }
    if (options.all) return callback(null, allowed)
    callback(null, allowed[0]!.address, allowed[0]!.family)
  })
}

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)

export interface ProbeOptions {
  timeoutMs?: number
  /** Faqat testlar uchun: lokal serverni tekshirishga ruxsat. */
  allowPrivateNetworks?: boolean
}

export function createProbes(options: ProbeOptions = {}): Probes {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS
  const allowPrivate = options.allowPrivateNetworks === true
  const lookup = allowPrivate ? undefined : publicLookup
  const blockedLiteral = (host: string) => !allowPrivate && isPrivateAddress(host.replace(/^\[|\]$/g, ""))

  return {
    http(url) {
      return new Promise((resolve) => {
        let target: URL
        try {
          target = new URL(url)
        } catch {
          return resolve(null)
        }
        if (blockedLiteral(target.hostname)) return resolve(null)
        const started = performance.now()
        const send = target.protocol === "https:" ? httpsRequest : httpRequest
        // Yo'naltirishga ergashilmaydi: 3xx ham "sayt javob berdi" degani.
        const request = send(
          target,
          { method: "GET", headers: { "User-Agent": "crm-monitor" }, lookup, signal: AbortSignal.timeout(timeoutMs) },
          (response) => {
            response.destroy()
            resolve({ status: response.statusCode ?? 0, ms: Math.round(performance.now() - started) })
          }
        )
        request.once("error", () => resolve(null))
        request.end()
      })
    },

    tls(host) {
      return new Promise((resolve) => {
        if (blockedLiteral(host)) return resolve(null)
        // Muddati o'tgan sertifikatni ham o'qish kerak — shuning uchun rad etilmaydi.
        const socket = connect({ host, port: 443, servername: host, rejectUnauthorized: false, timeout: timeoutMs, lookup })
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

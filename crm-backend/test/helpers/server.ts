import type { Server } from "node:http"
import type { AddressInfo } from "node:net"

import type { Express } from "express"
import { pino } from "pino"

export const silentLogger = pino({ level: "silent" })

export interface TestServer {
  url: string
  close: () => Promise<void>
}

/** Ilovani tasodifiy bo'sh portda ishga tushiradi (fetch bilan so'rov yuborish uchun). */
export async function listen(app: Express): Promise<TestServer> {
  const server = await new Promise<Server>((resolve, reject) => {
    const instance = app.listen(0, "127.0.0.1", (error) => (error ? reject(error) : resolve(instance)))
  })
  const { port } = server.address() as AddressInfo
  return {
    url: `http://127.0.0.1:${port}`,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  }
}

import { pino, type Logger } from "pino"

import type { Env } from "../config/env.ts"

/**
 * Yagona logger. Maxfiy qiymatlar (cookie, parol, token) logga tushmaydi.
 * Development'da o'qish oson format (pino-pretty), boshqa muhitlarda — JSON.
 */
export function createLogger(env: Pick<Env, "LOG_LEVEL" | "NODE_ENV">): Logger {
  return pino({
    level: env.LOG_LEVEL,
    redact: {
      paths: [
        "req.headers.cookie",
        "req.headers.authorization",
        'res.headers["set-cookie"]',
        "password",
        "*.password",
        "token",
        "*.token",
      ],
      censor: "[yashirin]",
    },
    transport:
      env.NODE_ENV === "development"
        ? { target: "pino-pretty", options: { translateTime: "SYS:HH:MM:ss", ignore: "pid,hostname" } }
        : undefined,
  })
}

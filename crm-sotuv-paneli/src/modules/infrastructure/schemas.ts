import { z } from "zod"

import type { Translator } from "@/i18n"

import type { Server, ServerInput } from "./types"

const SERVER_NAME = /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/
const IPV4 = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/

/** Server formasi. Son maydonlari matn sifatida saqlanadi (input), yuborishda butun songa o‘giriladi. */
export function createServerFormSchema(t: Translator) {
  const required = { error: t("infrastructure.validation.required") }
  const text = (max: number) =>
    z
      .string()
      .trim()
      .min(1, required)
      .max(max, { error: t("infrastructure.validation.tooLong", { max }) })
  const integer = (min: number, max: number) =>
    z
      .string()
      .trim()
      .min(1, required)
      .refine((value) => /^\d+$/.test(value) && Number(value) >= min && Number(value) <= max, {
        error: t("infrastructure.validation.integer", { min, max }),
      })

  return z.object({
    name: z
      .string()
      .trim()
      .toLowerCase()
      .min(1, required)
      .refine((value) => SERVER_NAME.test(value), { error: t("infrastructure.validation.serverName") }),
    provider: text(40),
    location: text(40),
    ipAddress: z
      .string()
      .trim()
      .min(1, required)
      .refine((value) => IPV4.test(value), { error: t("infrastructure.validation.ip") }),
    os: text(60),
    cpuCores: integer(1, 256),
    ramGb: integer(1, 4096),
    diskGb: integer(10, 100_000),
    notes: z
      .string()
      .trim()
      .max(300, { error: t("infrastructure.validation.tooLong", { max: 300 }) }),
  })
}

export type ServerFormValues = z.infer<ReturnType<typeof createServerFormSchema>>

export const EMPTY_SERVER_FORM: ServerFormValues = {
  name: "",
  provider: "",
  location: "",
  ipAddress: "",
  os: "Ubuntu 24.04 LTS",
  cpuCores: "4",
  ramGb: "8",
  diskGb: "160",
  notes: "",
}

export function serverToFormValues(server: Server): ServerFormValues {
  return {
    name: server.name,
    provider: server.provider,
    location: server.location,
    ipAddress: server.ipAddress,
    os: server.os,
    cpuCores: String(server.specs.cpuCores),
    ramGb: String(server.specs.ramGb),
    diskGb: String(server.specs.diskGb),
    notes: server.notes ?? "",
  }
}

export function serverFormToInput(values: ServerFormValues): ServerInput {
  return {
    name: values.name.trim().toLowerCase(),
    provider: values.provider.trim(),
    location: values.location.trim(),
    ipAddress: values.ipAddress.trim(),
    os: values.os.trim(),
    specs: { cpuCores: Number(values.cpuCores), ramGb: Number(values.ramGb), diskGb: Number(values.diskGb) },
    notes: values.notes.trim() || null,
  }
}

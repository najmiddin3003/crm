import os from "node:os"
import path from "node:path"

/** Lokal ishlash va testlar uchun MongoDB versiyasi (bu kompyuterda 8.x ishlamaydi — eski VC++ runtime). */
export const LOCAL_MONGOD_VERSION = "6.0.19"

/**
 * mongod binari: `MONGOD_BINARY` env, aks holda Windows'da keshdagi nusxa
 * (`~/.cache/mongodb-binaries/mongod-x64-win32-6.0.19.exe`), boshqa tizimlarda — PATH'dagi `mongod`.
 */
export function mongodBinaryPath(): string {
  if (process.env.MONGOD_BINARY) return process.env.MONGOD_BINARY
  if (process.platform === "win32") {
    return path.join(os.homedir(), ".cache", "mongodb-binaries", `mongod-x64-win32-${LOCAL_MONGOD_VERSION}.exe`)
  }
  return "mongod"
}

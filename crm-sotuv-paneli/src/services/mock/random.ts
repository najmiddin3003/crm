/**
 * Seed asosidagi tasodifiy sonlar generatori (mulberry32).
 * Bir xil seed — har safar bir xil demo ma’lumotlar.
 */
export function createRandom(seed: number) {
  let state = seed >>> 0

  function next(): number {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }

  /** [min, max] oralig‘idagi butun son. */
  function int(min: number, max: number): number {
    return Math.floor(next() * (max - min + 1)) + min
  }

  function float(min: number, max: number, digits = 1): number {
    const factor = 10 ** digits
    return Math.round((next() * (max - min) + min) * factor) / factor
  }

  function pick<T>(items: readonly T[]): T {
    return items[Math.floor(next() * items.length)]
  }

  function chance(probability: number): boolean {
    return next() < probability
  }

  /** MongoDB ObjectId ko‘rinishidagi 24 belgili hex ID (birinchi 8 belgi — vaqt). */
  function objectId(timestampMs: number): string {
    const time = Math.floor(timestampMs / 1000).toString(16).padStart(8, "0").slice(-8)
    let rest = ""
    for (let i = 0; i < 16; i++) rest += Math.floor(next() * 16).toString(16)
    return time + rest
  }

  return { next, int, float, pick, chance, objectId }
}

/** Satrdan barqaror butun son (hash) — masalan, server ID'sidan metrika seed'i uchun. */
export function hashString(value: string): number {
  let hash = 2166136261
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

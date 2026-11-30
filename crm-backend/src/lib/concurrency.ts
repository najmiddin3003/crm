/** Ro'yxatni bir vaqtda ko'pi bilan `limit` tadan qayta ishlaydi (tashqi tekshiruvlar uchun). */
export async function forEachLimit<T>(items: readonly T[], limit: number, fn: (item: T) => Promise<void>): Promise<void> {
  let next = 0
  const worker = async () => {
    while (next < items.length) await fn(items[next++]!)
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker))
}

/**
 * Bir vaqtda ko'pi bilan `limit` ta vazifa; qolganlari navbatda kutadi. Og'ir hisoblashlar
 * (parol xeshi) libuv thread pool'ini to'liq egallab, DNS va fayl amallarini to'xtatib qo'ymasin.
 */
export function createSemaphore(limit: number) {
  let active = 0
  const queue: (() => void)[] = []
  const release = () => {
    active -= 1
    queue.shift()?.()
  }
  return async function run<T>(task: () => Promise<T>): Promise<T> {
    if (active >= limit) await new Promise<void>((resolve) => queue.push(resolve))
    active += 1
    try {
      return await task()
    } finally {
      release()
    }
  }
}

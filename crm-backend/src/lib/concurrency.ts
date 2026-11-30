/** Ro'yxatni bir vaqtda ko'pi bilan `limit` tadan qayta ishlaydi (tashqi tekshiruvlar uchun). */
export async function forEachLimit<T>(items: readonly T[], limit: number, fn: (item: T) => Promise<void>): Promise<void> {
  let next = 0
  const worker = async () => {
    while (next < items.length) await fn(items[next++]!)
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker))
}

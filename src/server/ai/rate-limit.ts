const WINDOW_MS = 60_000
const MAX_REQUESTS_PER_WINDOW = 6

interface Bucket {
  count: number
  resetAt: number
}

const buckets = new Map<string, Bucket>()

export function consumeAiQuota(userId: string): boolean {
  const now = Date.now()
  const current = buckets.get(userId)

  if (!current || current.resetAt <= now) {
    buckets.set(userId, { count: 1, resetAt: now + WINDOW_MS })
    return true
  }

  if (current.count >= MAX_REQUESTS_PER_WINDOW) return false

  current.count += 1
  return true
}

export function resetAiQuota(userId: string): void {
  buckets.delete(userId)
}
import { buildSeedStore, MOCK_STORE_VERSION, type MockStore } from '@/mocks/seed-data'

const STORAGE_KEY = 'jobhunter-compass-mock-store'

let memoryStore: MockStore | null = null

function canUseStorage(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined'
}

export function loadStore(): MockStore {
  if (!canUseStorage()) {
    if (!memoryStore) memoryStore = buildSeedStore()
    return memoryStore
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as MockStore
      if (parsed.version === MOCK_STORE_VERSION) return parsed
    }
  } catch {
    // 忽略损坏缓存，重建种子数据
  }
  const seeded = buildSeedStore()
  saveStore(seeded)
  return seeded
}

export function saveStore(store: MockStore): void {
  if (!canUseStorage()) {
    memoryStore = store
    return
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store))
  } catch {
    memoryStore = store
  }
}

export function resetStore(): MockStore {
  const seeded = buildSeedStore()
  saveStore(seeded)
  return seeded
}

export function nextId(prefix: string, store: MockStore): string {
  return `${prefix}_${Date.now().toString(36)}_${store.applications.length + store.interviews.length + 1}`
}
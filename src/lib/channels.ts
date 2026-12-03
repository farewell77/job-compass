import { CHANNELS } from '@/lib/constants'

const STORAGE_KEY = 'jc_custom_channels'

function readCustom(): string[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : []
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (item): item is string => typeof item === 'string' && item.trim().length > 0,
    )
  } catch {
    return []
  }
}

export function getCustomChannels(): string[] {
  return readCustom()
}

export function getChannelOptions(): string[] {
  const preset: string[] = [...CHANNELS]
  const custom = readCustom().filter((item) => !preset.includes(item))
  return [...preset, ...custom]
}

export function addChannel(name: string): void {
  const value = name.trim()
  if (!value) return
  if ((CHANNELS as readonly string[]).includes(value)) return

  const custom = readCustom()
  if (custom.includes(value)) return
  custom.push(value)

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(custom))
  } catch {
    // 忽略隐私模式下的存储异常
  }
}

export function removeChannel(name: string): void {
  const value = name.trim()
  if (!value) return

  const custom = readCustom().filter((item) => item !== value)
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(custom))
  } catch {
    // 忽略隐私模式下的存储异常
  }
}
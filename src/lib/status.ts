export const APP_STATUS = [
  '待投递',
  '已投递',
  '笔试',
  '面试中',
  'Offer',
  '已接受',
  '已拒绝',
  '已放弃',
] as const

export type AppStatus = (typeof APP_STATUS)[number]

export const TRANSITIONS: Record<AppStatus, readonly AppStatus[]> = {
  待投递: ['已投递', '已放弃'],
  已投递: ['笔试', '面试中', '已拒绝', '已放弃'],
  笔试: ['面试中', '已拒绝', '已放弃'],
  面试中: ['笔试', 'Offer', '已拒绝', '已放弃'],
  Offer: ['已接受', '已拒绝', '已放弃'],
  已接受: ['Offer', '已放弃'],
  已拒绝: ['待投递', '已投递'],
  已放弃: ['待投递'],
}

export function isAppStatus(value: string): value is AppStatus {
  return (APP_STATUS as readonly string[]).includes(value)
}

export function canTransition(from: AppStatus, to: AppStatus): boolean {
  return TRANSITIONS[from].includes(to)
}

export function isTerminal(status: AppStatus): boolean {
  return TRANSITIONS[status].length === 0
}

export interface StatusHistoryItem {
  status: AppStatus
  time: string
  note: string
}

export function parseHistory(raw: string): StatusHistoryItem[] {
  try {
    const arr: unknown = JSON.parse(raw)
    if (!Array.isArray(arr)) return []
    return arr
      .filter((x): x is Record<string, unknown> => typeof x === 'object' && x !== null)
      .filter((x) => typeof x.status === 'string' && isAppStatus(x.status))
      .map((x) => ({
        status: x.status as AppStatus,
        time: typeof x.time === 'string' ? x.time : '',
        note: typeof x.note === 'string' ? x.note : '',
      }))
  } catch {
    return []
  }
}

export function stringifyHistory(items: StatusHistoryItem[]): string {
  return JSON.stringify(items)
}

/**
 * 前进到历史中不存在的状态时追加；回退到历史中出现过的状态时截断后续节点并更新时间。
 * 这样来回切换不会让时间线不断堆积重复节点。
 */
export function applyStatusTransition(
  history: StatusHistoryItem[],
  to: AppStatus,
  note: string,
  time: string,
): StatusHistoryItem[] {
  const index = history.findIndex((item) => item.status === to)
  if (index >= 0) {
    const trimmed = history.slice(0, index + 1)
    const last = trimmed[trimmed.length - 1]
    if (last) {
      trimmed[trimmed.length - 1] = {
        ...last,
        time,
        note: note.trim().length > 0 ? note : last.note,
      }
    }
    return trimmed
  }
  return [...history, { status: to, time, note }]
}

export function reachedStage(history: { status: string }[], stage: AppStatus): boolean {
  return history.some((item) => item.status === stage)
}

export const STATUS_STAGE_ORDER: readonly AppStatus[] = [
  '待投递',
  '已投递',
  '笔试',
  '面试中',
  'Offer',
  '已接受',
  '已拒绝',
  '已放弃',
]
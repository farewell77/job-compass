import dayjs from 'dayjs'
import 'dayjs/locale/zh-cn'
import relativeTime from 'dayjs/plugin/relativeTime'

dayjs.locale('zh-cn')
dayjs.extend(relativeTime)

export { dayjs }

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  return dayjs(iso).format('YYYY-MM-DD HH:mm')
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  return dayjs(iso).format('YYYY-MM-DD')
}

export function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  return dayjs(iso).format('MM-DD HH:mm')
}

export function formatMonth(month: string): string {
  return dayjs(`${month}-01`).format('YYYY 年 M 月')
}

export function countdownText(iso: string | null | undefined): string {
  if (!iso) return '暂无安排'
  const target = dayjs(iso)
  const diffMinutes = target.diff(dayjs(), 'minute')
  if (diffMinutes < 0) return '已结束'
  const days = Math.floor(diffMinutes / (60 * 24))
  const hours = Math.floor((diffMinutes % (60 * 24)) / 60)
  const minutes = diffMinutes % 60
  if (days > 0) return `${days} 天 ${hours} 小时后`
  if (hours > 0) return `${hours} 小时 ${minutes} 分钟后`
  if (minutes > 0) return `${minutes} 分钟后`
  return '即将开始'
}

export function percent(value: number): string {
  return `${(value * 100).toFixed(1)}%`
}

export function parseTags(raw: string): string[] {
  return raw
    .split(',')
    .map((tag) => tag.trim())
    .filter((tag) => tag.length > 0)
}

export function monthsAround(): string[] {
  const base = dayjs()
  return Array.from({ length: 5 }, (_, index) => base.add(index - 2, 'month').format('YYYY-MM'))
}
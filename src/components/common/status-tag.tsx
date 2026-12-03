import { Tag } from 'antd'
import { STATUS_BG, STATUS_COLORS } from '@/lib/constants'
import { isAppStatus } from '@/lib/status'

export function StatusTag({ status }: { status: string }) {
  const valid = isAppStatus(status)
  const color = valid ? STATUS_COLORS[status] : '#8c8c8c'
  const background = valid ? STATUS_BG[status] : '#f5f5f5'
  return (
    <Tag style={{ color, background, borderColor: `${color}33`, marginInlineEnd: 0 }}>
      {status}
    </Tag>
  )
}
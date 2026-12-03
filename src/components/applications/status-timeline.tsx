import { Empty, Timeline } from 'antd'
import { parseHistory } from '@/lib/status'
import { STATUS_COLORS } from '@/lib/constants'
import { formatDateTime } from '@/lib/format'

export function StatusTimeline({ raw }: { raw: string }) {
  const items = parseHistory(raw)
    .slice()
    .reverse()

  if (items.length === 0) {
    return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无状态变更记录" />
  }

  return (
    <Timeline
      items={items.map((item) => ({
        color: STATUS_COLORS[item.status],
        children: (
          <div>
            <div style={{ fontWeight: 500 }}>{item.status}</div>
            <div className="timeline-note">{formatDateTime(item.time)}</div>
            {item.note ? <div className="timeline-note">{item.note}</div> : null}
          </div>
        ),
      }))}
    />
  )
}
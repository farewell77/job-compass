'use client'

import { useMemo } from 'react'
import { Card, Empty, Tag, Tooltip } from 'antd'
import { percent } from '@/lib/format'
import { parseHistory } from '@/lib/status'
import type { ApplicationListItem } from '@/types'

function barGradient(rate: number): string {
  if (rate >= 0.5) return 'linear-gradient(90deg, #23a26d, #57c98a)'
  if (rate >= 0.2) return 'linear-gradient(90deg, #4f8ff7, #7fb0ff)'
  return 'linear-gradient(90deg, #b6c2d4, #cfd8e6)'
}

function rateColor(rate: number): string {
  if (rate >= 0.5) return '#1f8f5c'
  if (rate >= 0.2) return '#2f6be0'
  return '#8c9bb5'
}

export function ChannelEfficiency({ applications }: { applications: ApplicationListItem[] }) {
  const rows = useMemo(() => {
    const map = new Map<string, { total: number; interviewed: number; offers: number }>()

    applications.forEach((app) => {
      const history = parseHistory(app.statusHistory)
      const entry = map.get(app.channel) ?? { total: 0, interviewed: 0, offers: 0 }
      entry.total += 1
      if (history.some((item) => item.status === '面试中')) entry.interviewed += 1
      if (history.some((item) => item.status === 'Offer')) entry.offers += 1
      map.set(app.channel, entry)
    })

    return Array.from(map, ([channel, value]) => ({
      channel,
      ...value,
      rate: value.total > 0 ? value.interviewed / value.total : 0,
    })).sort((a, b) => b.total - a.total)
  }, [applications])

  const maxTotal = Math.max(1, ...rows.map((row) => row.total))

  return (
    <Card title="渠道效率" extra={<Tag>按投递量排序</Tag>} style={{ height: '100%' }}>
      {rows.length === 0 ? (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无渠道数据" />
      ) : (
        <div className="channel-list">
          {rows.map((row) => (
            <Tooltip
              key={row.channel}
              title={`${row.channel}：投递 ${row.total} 个，进入面试 ${row.interviewed} 个，Offer ${row.offers} 个，面试率 ${percent(row.rate)}`}
            >
              <div className="channel-row">
                <span className="channel-row__name">{row.channel}</span>
                <span className="channel-row__bar">
                  <i
                    style={{
                      width: `${(row.total / maxTotal) * 100}%`,
                      background: barGradient(row.rate),
                    }}
                  />
                </span>
                <span className="channel-row__count">{row.total}</span>
                <span className="channel-row__rate" style={{ color: rateColor(row.rate) }}>
                  面试率 {percent(row.rate)}
                </span>
              </div>
            </Tooltip>
          ))}
        </div>
      )}
    </Card>
  )
}
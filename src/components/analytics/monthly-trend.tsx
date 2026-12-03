'use client'

import { useMemo } from 'react'
import type { CSSProperties } from 'react'
import { Card, Tag, Tooltip } from 'antd'
import dayjs from 'dayjs'
import type { ApplicationListItem } from '@/types'

const CURRENT_BAR = 'linear-gradient(180deg, #4ecb8d, #1f9d63)'
const RECENT_BAR = 'linear-gradient(180deg, #6fd0c0, #2aa8a0)'
const EARLIER_BAR = 'linear-gradient(180deg, #8fb0f5, #4f7fe0)'

function barStyle(index: number, total: number, count: number, max: number): CSSProperties {
  const isCurrent = index === total - 1
  const background = isCurrent ? CURRENT_BAR : index >= total - 3 ? RECENT_BAR : EARLIER_BAR
  return {
    height: count === 0 ? '2px' : `${(count / max) * 100}%`,
    background,
  }
}

export function MonthlyTrend({ applications }: { applications: ApplicationListItem[] }) {
  const months = useMemo(() => {
    const base = dayjs()
    return Array.from({ length: 6 }, (_, index) => {
      const month = base.subtract(5 - index, 'month')
      const key = month.format('YYYY-MM')
      const count = applications.filter(
        (app) => dayjs(app.appliedAt ?? app.createdAt).format('YYYY-MM') === key,
      ).length
      return { key, label: month.format('M 月'), count }
    })
  }, [applications])

  const max = Math.max(1, ...months.map((month) => month.count))

  const insight = useMemo(() => {
    const total = months.reduce((sum, month) => sum + month.count, 0)
    const peak = months.reduce<{ label: string; count: number }>(
      (best, month) => (month.count > best.count ? { label: month.label, count: month.count } : best),
      { label: '-', count: 0 },
    )
    const current = months[months.length - 1]?.count ?? 0
    const previous = months[months.length - 2]?.count ?? 0
    const delta = current - previous

    const trend =
      delta > 0
        ? `比上月多 ${delta} 个，节奏在提速`
        : delta < 0
          ? `比上月少 ${-delta} 个，适当调整也很好`
          : '与上月持平，保持节奏'

    const summary =
      total === 0
        ? '最近 6 个月还没有投递记录，从第一个岗位开始，进度就会动起来。'
        : `最近 6 个月共投递 ${total} 个岗位，${peak.label}最集中（${peak.count} 个）；本月 ${current} 个，${trend}。`

    const cheer =
      current === 0
        ? '慢一点也没关系，挑一个最想去的岗位，重新出发。'
        : total >= 30
          ? '持续投递已经积累了足够的样本，接下来把精力放在复盘和面试准备上，Offer 会来的。'
          : '每一次投递和每一场面试都在积累筹码，保持复盘，机会正在靠近。'

    return { summary, cheer }
  }, [months])

  return (
    <Card title="投递趋势" extra={<Tag>最近 6 个月</Tag>} className="trend-card" style={{ height: '100%' }}>
      <div className="trend-chart">
        {months.map((month, index) => (
          <Tooltip key={month.key} title={`${month.label}：${month.count} 次投递`}>
            <div className="trend-chart__item">
              <span className="trend-chart__value">{month.count}</span>
              <div className="trend-chart__track">
                <div
                  className="trend-chart__bar"
                  style={barStyle(index, months.length, month.count, max)}
                />
              </div>
              <span className="trend-chart__label">{month.label}</span>
            </div>
          </Tooltip>
        ))}
      </div>

      <div className="trend-insight">
        <div className="trend-insight__summary">{insight.summary}</div>
        <div className="trend-insight__cheer">{insight.cheer}</div>
      </div>
    </Card>
  )
}
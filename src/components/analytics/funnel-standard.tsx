'use client'

import { Tooltip } from 'antd'
import { percent } from '@/lib/format'
import type { FunnelData } from '@/types'

const LAYER_WIDTHS = ['100%', '82%', '64%', '46%'] as const

const LAYER_GRADIENTS = [
  'linear-gradient(135deg, #3b4f9e 0%, #4f6fe0 100%)',
  'linear-gradient(135deg, #4f6fe0 0%, #5f9bf5 100%)',
  'linear-gradient(135deg, #1f9d94 0%, #43c6b5 100%)',
  'linear-gradient(135deg, #2f9e5f 0%, #52c97f 100%)',
] as const

interface Stage {
  key: string
  label: string
  value: number
  hint: string
}

export function FunnelStandard({ data }: { data: FunnelData }) {
  const stages: Stage[] = [
    { key: 'total', label: '岗位总数', value: data.total, hint: '全部投递记录' },
    { key: 'written', label: '进入笔试', value: data.written, hint: '收到笔试 / 测评' },
    { key: 'interviewed', label: '进入面试', value: data.interviewed, hint: '至少一轮面试' },
    { key: 'offer', label: '拿到 Offer', value: data.offer, hint: '含已接受' },
  ]

  const total = Math.max(1, data.total)
  const tip = (stage: Stage): string =>
    `${stage.label}：${stage.value} 个（占岗位总数 ${percent(stage.value / total)}）`

  return (
    <div className="funnel-standard">
      <div className="funnel-labels">
        {stages.map((stage) => (
          <div className="funnel-stage" key={stage.key}>
            <Tooltip title={tip(stage)} placement="left">
              <span className="funnel-stage__name">{stage.label}</span>
            </Tooltip>
            <span className="funnel-stage__value">{stage.value}</span>
            <span className="funnel-stage__sub">{stage.hint}</span>
          </div>
        ))}
      </div>

      <div className="funnel-figure">
        {stages.map((stage, index) => (
          <Tooltip key={stage.key} title={tip(stage)} placement="right">
            <div
              className="funnel-shape"
              style={{
                width: LAYER_WIDTHS[index] ?? '100%',
                background: LAYER_GRADIENTS[index] ?? LAYER_GRADIENTS[0],
              }}
            >
              <span className="funnel-shape__label">{stage.label}</span>
              <span className="funnel-shape__value">{stage.value}</span>
            </div>
          </Tooltip>
        ))}
      </div>
    </div>
  )
}
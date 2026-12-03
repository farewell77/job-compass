'use client'

import { Card, Col, Row, Skeleton, Tooltip } from 'antd'
import { useAsync } from '@/hooks/use-async'
import { api } from '@/lib/api-client'
import { percent } from '@/lib/format'
import { PageHeader } from '@/components/common/page-header'
import { ErrorState } from '@/components/common/error-state'
import { EmptyState } from '@/components/common/empty-state'
import { FunnelStandard } from '@/components/analytics/funnel-standard'
import { ChannelEfficiency } from '@/components/analytics/channel-efficiency'
import { MonthlyTrend } from '@/components/analytics/monthly-trend'
import type { ApplicationListItem, FunnelData, ListApplicationsResult } from '@/types'

const PAGE_SIZE = 50

async function loadAllApplications(): Promise<ApplicationListItem[]> {
  const first = await api.get<ListApplicationsResult>('/api/applications', {
    page: 1,
    pageSize: PAGE_SIZE,
  })
  const pages = Math.ceil(first.total / PAGE_SIZE)
  if (pages <= 1) return first.items

  const rest = await Promise.all(
    Array.from({ length: pages - 1 }, (_, index) =>
      api.get<ListApplicationsResult>('/api/applications', {
        page: index + 2,
        pageSize: PAGE_SIZE,
      }),
    ),
  )

  return [first, ...rest].flatMap((page) => page.items)
}

export default function AnalyticsPage() {
  const funnelState = useAsync<FunnelData>(
    () => api.get<FunnelData>('/api/analytics/funnel'),
    'analytics-funnel',
  )
  const applicationState = useAsync<ApplicationListItem[]>(
    () => loadAllApplications(),
    'analytics-applications',
  )

  if (funnelState.error) {
    return (
      <div>
        <PageHeader title="数据分析" />
        <ErrorState message={funnelState.error} onRetry={funnelState.refetch} />
      </div>
    )
  }

  if (funnelState.loading && !funnelState.data) {
    return (
      <div>
        <PageHeader title="数据分析" />
        <Skeleton active paragraph={{ rows: 10 }} />
      </div>
    )
  }

  const funnel = funnelState.data
  const applications = applicationState.data ?? []
  const overall = funnel && funnel.total > 0 ? funnel.offer / funnel.total : 0

  return (
    <div>
      <PageHeader
        title="数据分析"
        description="从投递到 Offer，看看你目前走到哪一步、哪条渠道更有效，以及每个月的投递节奏。"
      />

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={16}>
          <Card title="投递漏斗" style={{ height: '100%' }}>
            {funnel && funnel.total > 0 ? (
              <FunnelStandard data={funnel} />
            ) : (
              <EmptyState title="暂无漏斗数据" description="新增岗位并推进状态后会自动生成" />
            )}
          </Card>
        </Col>

        <Col xs={24} lg={8}>
          <Card title="整体转化率" style={{ height: '100%' }}>
            <div className="overall-rate">
              <Tooltip
                title={`投递 ${funnel?.total ?? 0} 个岗位，${funnel?.offer ?? 0} 个拿到 Offer，整体转化率 ${percent(overall)}`}
              >
                <div
                  className="overall-rate__ring"
                  style={{ background: `conic-gradient(from -90deg, #2aa8a0 0%, #2bb673 ${overall * 100}%, #eef2f8 ${overall * 100}%)` }}
                >
                  <div className="overall-rate__hole">
                    <span className="overall-rate__value">{percent(overall)}</span>
                    <span className="overall-rate__label">投递 → Offer</span>
                  </div>
                </div>
              </Tooltip>
              <div className="overall-rate__hint">
                每 100 个岗位，约 {Math.round(overall * 100)} 个最终拿到 Offer。
              </div>
            </div>
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} lg={12}>
          <ChannelEfficiency applications={applications} />
        </Col>
        <Col xs={24} lg={12}>
          <MonthlyTrend applications={applications} />
        </Col>
      </Row>
    </div>
  )
}
'use client'

import { useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { Button, Card, Col, List, Progress, Row, Skeleton, Space, Statistic, Tag } from 'antd'
import { ArrowRightOutlined, ClockCircleOutlined } from '@ant-design/icons'
import { useAsync } from '@/hooks/use-async'
import { api } from '@/lib/api-client'
import { STATUS_COLORS } from '@/lib/constants'
import { countdownText, dayjs, formatShortDate } from '@/lib/format'
import { isAppStatus } from '@/lib/status'
import { PageHeader } from '@/components/common/page-header'
import { ErrorState } from '@/components/common/error-state'
import { EmptyState } from '@/components/common/empty-state'
import { DeadlineTicker } from '@/components/dashboard/deadline-ticker'
import type { DashboardStats, InterviewWithApplication } from '@/types'

interface StatItem {
  label: string
  value: number
  href: string
  color: string
}

interface DisplayRow {
  status: string
  count: number

}

export function DashboardHome() {
  const router = useRouter()
  const { data, loading, error, refetch } = useAsync<DashboardStats>(
    () => api.get<DashboardStats>('/api/dashboard/stats'),
    'dashboard',
  )
  const interviewState = useAsync<InterviewWithApplication[]>(
    () => api.get<InterviewWithApplication[]>('/api/interviews'),
    'dashboard-interviews',
  )

  const recentInterviews = useMemo(() => {
    const now = dayjs()
    const limit = now.add(7, 'day').endOf('day')
    return (interviewState.data ?? [])
      .filter((item) => {
        if (item.status === '已取消') return false
        const time = dayjs(item.scheduledAt)
        return time.isAfter(now.subtract(30, 'minute')) && time.isBefore(limit)
      })
      .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime())
      .slice(0, 6)
  }, [interviewState.data])

  const todayTodos = useMemo(
    () =>
      (interviewState.data ?? [])
        .filter((item) => {
          if (item.status === '已取消' || item.status === '已完成') return false
          return dayjs(item.scheduledAt).isSame(dayjs(), 'day')
        })
        .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime()),
    [interviewState.data],
  )

  const displayDistribution = useMemo<DisplayRow[]>(() => {
    const rows = data?.statusDistribution ?? []
    const offer = rows.find((item) => item.status === 'Offer')?.count ?? 0
    const accepted = rows.find((item) => item.status === '已接受')?.count ?? 0
    return rows
      .filter((item) => item.status !== '已接受')
      .map((item) =>
        item.status === 'Offer'
          ? { status: 'Offer', count: offer + accepted }
          : { status: item.status, count: item.count },
      )
  }, [data?.statusDistribution])

  if (error) {
    return (
      <div>
        <PageHeader title="首页总览" />
        <ErrorState message={error} onRetry={refetch} />
      </div>
    )
  }

  if (loading && !data) {
    return (
      <div>
        <PageHeader title="首页总览" />
        <Skeleton active paragraph={{ rows: 12 }} />
      </div>
    )
  }

  const stats = data
  const cards: StatItem[] = stats
    ? [
        { label: '岗位总数', value: stats.total, href: '/applications', color: '#1677ff' },
        { label: '笔试中', value: stats.written, href: '/applications', color: '#722ed1' },
        { label: '面试中', value: stats.interviewing, href: '/kanban', color: '#fa8c16' },
        { label: 'Offer / 已接受', value: stats.offers, href: '/applications', color: '#52c41a' },
      ]
    : []

  const distributionTotal = displayDistribution.reduce((sum, item) => sum + item.count, 0)

  return (
    <div>
      {stats && stats.todayInterviews.length > 0 ? (
        <DeadlineTicker
          interviews={stats.todayInterviews}
          onOpen={() => router.push('/calendar')}
        />
      ) : null}

      <PageHeader
        title="首页总览"
        description="汇总岗位规模、今日待办与最近面试安排，并展示各阶段岗位分布，帮你判断下一步优先跟进哪里。"
        extra={
          <Button type="primary" onClick={() => router.push('/ai-email')}>
            AI智能识别
          </Button>
        }
      />

      <Row gutter={[16, 16]}>
        {cards.map((item) => (
          <Col key={item.label} xs={12} lg={6}>
            <Card hoverable onClick={() => router.push(item.href)}>
              <div className="stat-card__label">{item.label}</div>
              <div className="stat-card__value" style={{ color: item.color }}>
                {item.value}
              </div>
            </Card>
          </Col>
        ))}
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }} align="stretch">
        <Col xs={24} lg={12}>
          <Card
            title="今日待办"
            extra={<Tag>{todayTodos.length} 项</Tag>}
            style={{ height: '100%' }}
            styles={{ body: { minHeight: 300 } }}
          >
            {interviewState.loading && !interviewState.data ? (
              <Skeleton active paragraph={{ rows: 4 }} />
            ) : todayTodos.length > 0 ? (
              <List
                dataSource={todayTodos.slice(0, 6)}
                renderItem={(interview) => (
                  <List.Item
                    actions={[
                      <Button
                        key="view"
                        type="link"
                        size="small"
                        onClick={() => router.push(`/applications/${interview.applicationId}`)}
                      >
                        查看
                      </Button>,
                    ]}
                  >
                    <List.Item.Meta
                      title={`${interview.companyName} · ${interview.jobTitle}`}
                      description={`${interview.interviewType} · ${dayjs(interview.scheduledAt).format('HH:mm')} · ${interview.format}`}
                    />
                    <Tag color={interview.status === '待确认' ? 'gold' : 'default'}>
                      {interview.status}
                    </Tag>
                  </List.Item>
                )}
              />
            ) : (
              <EmptyState title="今天没有待办" description="保持节奏，准备好今天的面试" />
            )}
          </Card>
        </Col>

        <Col xs={24} lg={12}>
          <Card
            title="最近 7 天面试"
            style={{ height: '100%' }}
            styles={{ body: { minHeight: 300 } }}
            extra={
              <Space size={4}>
                <Tag>{recentInterviews.length} 场</Tag>
                <Button type="link" size="small" onClick={() => router.push('/calendar')}>
                  面试日历 <ArrowRightOutlined />
                </Button>
              </Space>
            }
          >
            {interviewState.loading && !interviewState.data ? (
              <Skeleton active paragraph={{ rows: 4 }} />
            ) : recentInterviews.length > 0 ? (
              <List
                dataSource={recentInterviews}
                renderItem={(interview) => (
                  <List.Item
                    actions={[
                      <Tag key="cd" color="orange" icon={<ClockCircleOutlined />}>
                        {countdownText(interview.scheduledAt)}
                      </Tag>,
                    ]}
                  >
                    <List.Item.Meta
                      title={`${interview.companyName} · ${interview.jobTitle}`}
                      description={`${interview.interviewType} · ${formatShortDate(interview.scheduledAt)} · ${interview.format}`}
                    />
                  </List.Item>
                )}
              />
            ) : (
              <EmptyState
                title="最近 7 天暂无面试"
                description="收到面试通知后，粘贴邮件即可自动加入日历"
              />
            )}
          </Card>
        </Col>
      </Row>

      <Card title="状态分布" style={{ marginTop: 16 }}>
        {displayDistribution.length > 0 ? (
          <Space direction="vertical" size={10} style={{ width: '100%' }}>
            {displayDistribution.map((item) => (
              <div key={item.status} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span style={{ flexShrink: 0, width: 64, fontSize: 13, color: '#595959' }}>
                  {item.status}
                </span>
                <Progress
                  percent={Math.round((item.count / Math.max(1, distributionTotal)) * 100)}
                  showInfo={false}
                  strokeColor={isAppStatus(item.status) ? STATUS_COLORS[item.status] : '#1677ff'}
                  style={{ flex: 1, margin: 0 }}
                />
                <span style={{ width: 32, textAlign: 'right', fontSize: 13 }}>{item.count}</span>
              </div>
            ))}
          </Space>
        ) : (
          <Statistic title="暂无数据" value={0} />
        )}
      </Card>
    </div>
  )
}
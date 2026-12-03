'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  Button,
  Calendar,
  Card,
  Col,
  DatePicker,
  List,
  Row,
  Segmented,
  Skeleton,
  Space,
  Tag,
} from 'antd'
import type { CalendarProps } from 'antd'
import dayjs, { type Dayjs } from 'dayjs'
import {
  CalendarOutlined,
  LeftOutlined,
  PlusOutlined,
  ReloadOutlined,
  RightOutlined,
} from '@ant-design/icons'
import { api } from '@/lib/api-client'
import { INTERVIEW_TYPE_COLORS } from '@/lib/constants'
import { formatDateTime } from '@/lib/format'
import { PageHeader } from '@/components/common/page-header'
import { ErrorState } from '@/components/common/error-state'
import { InterviewDrawer } from '@/components/interviews/interview-drawer'
import { useAsync } from '@/hooks/use-async'
import type { Application, Interview, ListApplicationsResult } from '@/types'

type InterviewRow = Interview & { companyName: string; jobTitle: string }
type CalendarMode = 'month' | 'year'

export default function CalendarPage() {
  const router = useRouter()
  const [mode, setMode] = useState<CalendarMode>('month')
  const [selectedDate, setSelectedDate] = useState<Dayjs>(dayjs())
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [editing, setEditing] = useState<Interview | null>(null)

  const interviewsState = useAsync<InterviewRow[]>(
    () => api.get<InterviewRow[]>('/api/interviews'),
    'calendar-interviews',
  )
  const applicationsState = useAsync<ListApplicationsResult>(
    () => api.get<ListApplicationsResult>('/api/applications', { page: 1, pageSize: 50 }),
    'calendar-applications',
  )

  const applications = useMemo<Pick<Application, 'id' | 'companyName' | 'jobTitle'>[]>(
    () =>
      (applicationsState.data?.items ?? []).map((item) => ({
        id: item.id,
        companyName: item.companyName,
        jobTitle: item.jobTitle,
      })),
    [applicationsState.data],
  )

  const grouped = useMemo(() => {
    const map = new Map<string, InterviewRow[]>()
    ;(interviewsState.data ?? []).forEach((interview) => {
      const key = dayjs(interview.scheduledAt).format('YYYY-MM-DD')
      const list = map.get(key) ?? []
      list.push(interview)
      map.set(key, list)
    })
    return map
  }, [interviewsState.data])

  const byMonth = useMemo(() => {
    const map = new Map<string, InterviewRow[]>()
    ;(interviewsState.data ?? []).forEach((interview) => {
      const key = dayjs(interview.scheduledAt).format('YYYY-MM')
      const list = map.get(key) ?? []
      list.push(interview)
      map.set(key, list)
    })
    map.forEach((list) => {
      list.sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime())
    })
    return map
  }, [interviewsState.data])

  const selectedMonth = selectedDate.format('YYYY-MM')
  const dayList = grouped.get(selectedDate.format('YYYY-MM-DD')) ?? []
  const monthList = byMonth.get(selectedMonth) ?? []
  const displayList = mode === 'year' ? monthList : dayList
  const year = selectedDate.year()

  const months = useMemo(
    () =>
      Array.from({ length: 12 }, (_, index) => {
        const month = dayjs(`${year}-${String(index + 1).padStart(2, '0')}-01`)
        return {
          month,
          list: byMonth.get(month.format('YYYY-MM')) ?? [],
        }
      }),
    [year, byMonth],
  )

  const yearTotal = useMemo(
    () =>
      (interviewsState.data ?? []).filter(
        (item) => dayjs(item.scheduledAt).year() === year,
      ).length,
    [interviewsState.data, year],
  )

  function reloadAll(): void {
    interviewsState.refetch()
    applicationsState.refetch()
  }

  function shiftYear(delta: number): void {
    setSelectedDate((previous) => previous.add(delta, 'year'))
  }

  const cellRender: NonNullable<CalendarProps<Dayjs>['cellRender']> = (current, info) => {
    if (info.type !== 'date') return info.originNode
    const inMonth =
      current.year() === selectedDate.year() && current.month() === selectedDate.month()
    const list = grouped.get(current.format('YYYY-MM-DD')) ?? []
    const isToday = current.isSame(dayjs(), 'day')

    return (
      <div
        style={{
          padding: '2px 0',
          borderRadius: 6,
          background: inMonth ? undefined : 'rgba(15, 42, 90, 0.035)',
          opacity: inMonth ? 1 : 0.62,
        }}
      >
        <div
          style={{
            fontSize: 13,
            color: isToday ? '#1677ff' : inMonth ? '#1f2f4d' : '#a9b6cd',
            fontWeight: isToday || inMonth ? 600 : 400,
          }}
        >
          {inMonth ? current.date() : `${current.month() + 1}/${current.date()}`}
        </div>
        {list.slice(0, 2).map((interview) => (
          <div
            key={interview.id}
            className="calendar-event"
            style={{
              background: `${INTERVIEW_TYPE_COLORS[interview.interviewType] ?? '#1677ff'}14`,
              color: INTERVIEW_TYPE_COLORS[interview.interviewType] ?? '#1677ff',
              opacity: inMonth ? 1 : 0.55,
            }}
            title={`${interview.companyName} · ${interview.interviewType}`}
          >
            {interview.companyName} {interview.interviewType}
          </div>
        ))}
        {list.length > 2 ? (
          <div style={{ fontSize: 11, color: '#8c8c8c', paddingLeft: 4 }}>+{list.length - 2} 场</div>
        ) : null}
      </div>
    )
  }

  if (interviewsState.error) {
    return (
      <div>
        <PageHeader title="面试日历" />
        <ErrorState message={interviewsState.error} onRetry={interviewsState.refetch} />
      </div>
    )
  }

  const monthView = (
    <Calendar
      value={selectedDate}
      onSelect={(date) => setSelectedDate(date)}
      cellRender={cellRender}
      headerRender={() => null}
      fullscreen
    />
  )

  const yearView = (
    <div className="calendar-year__grid">
      {months.map(({ month, list }) => {
        const active = month.format('YYYY-MM') === selectedMonth
        return (
          <button
            key={month.format('YYYY-MM')}
            type="button"
            className={`calendar-month${active ? ' calendar-month--active' : ''}`}
            onClick={() => setSelectedDate(month)}
          >
            <div className="calendar-month__head">
              <span className="calendar-month__name">{month.month() + 1} 月</span>
              <Tag color={list.length > 0 ? 'blue' : 'default'} style={{ marginInlineEnd: 0 }}>
                {list.length} 场
              </Tag>
            </div>
            <div className="calendar-month__body">
              {list.slice(0, 2).map((interview) => (
                <div key={interview.id} className="calendar-month__item">
                  <span
                    className="calendar-month__dot"
                    style={{
                      background: INTERVIEW_TYPE_COLORS[interview.interviewType] ?? '#1677ff',
                    }}
                  />
                  <span>
                    {interview.companyName} · {interview.interviewType}
                  </span>
                </div>
              ))}
              {list.length > 2 ? (
                <div className="calendar-month__more">+{list.length - 2} 场</div>
              ) : null}
              {list.length === 0 ? <div className="calendar-month__empty">暂无安排</div> : null}
            </div>
          </button>
        )
      })}
    </div>
  )

  return (
    <div>
      <PageHeader
        title="面试日历"
        description="可按月或按年查看面试安排；点击日期或月份查看当天与整月详情"
        extra={
          <Space>
            <Button icon={<ReloadOutlined />} onClick={reloadAll} aria-label="刷新面试日历">
              刷新
            </Button>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => {
                setEditing(null)
                setDrawerOpen(true)
              }}
            >
              新增面试
            </Button>
          </Space>
        }
      />

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={16}>
          <Card bodyStyle={{ padding: 12 }}>
            <div className="calendar-toolbar">
              <DatePicker
                picker={mode === 'year' ? 'year' : 'month'}
                value={selectedDate}
                allowClear={false}
                format={mode === 'year' ? 'YYYY 年' : 'YYYY 年 M 月'}
                onChange={(date) => {
                  if (date) setSelectedDate(date)
                }}
                style={{ width: mode === 'year' ? 130 : 170 }}
              />
              {mode === 'year' ? (
                <Space size={4}>
                  <Button
                    size="small"
                    icon={<LeftOutlined />}
                    onClick={() => shiftYear(-1)}
                    aria-label="上一年"
                  />
                  <Button
                    size="small"
                    icon={<RightOutlined />}
                    onClick={() => shiftYear(1)}
                    aria-label="下一年"
                  />
                </Space>
              ) : null}
              <div style={{ flex: 1 }} />
              <Segmented
                value={mode}
                onChange={(value) => setMode(value as CalendarMode)}
                options={[
                  { label: '月视图', value: 'month' },
                  { label: '年视图', value: 'year' },
                ]}
              />
            </div>
            {interviewsState.loading && !interviewsState.data ? (
              <Skeleton active paragraph={{ rows: 10 }} />
            ) : mode === 'month' ? (
              monthView
            ) : (
              yearView
            )}
          </Card>
        </Col>

        <Col xs={24} lg={8}>
          <Card
            title={
              <Space wrap>
                <CalendarOutlined />
                {mode === 'year'
                  ? `${selectedDate.format('YYYY 年 M 月')}`
                  : selectedDate.format('M 月 D 日')}
                <Tag>{mode === 'year' ? `当月 ${monthList.length} 场` : `当天 ${dayList.length} 场`}</Tag>
                <Tag color="blue">
                  {mode === 'year' ? `全年 ${yearTotal} 场` : `本月 ${monthList.length} 场`}
                </Tag>
              </Space>
            }
            styles={{ body: { maxHeight: 660, overflowY: 'auto', paddingRight: 8 } }}
          >
            {displayList.length === 0 ? (
              <div style={{ padding: '24px 0', textAlign: 'center', color: '#bfbfbf' }}>
                {mode === 'year' ? '这个月没有面试安排' : '当天没有面试安排'}
              </div>
            ) : (
              <List
                dataSource={displayList}
                renderItem={(interview) => (
                  <List.Item
                    actions={[
                      <Button
                        key="edit"
                        type="link"
                        size="small"
                        onClick={() => {
                          setEditing(interview)
                          setDrawerOpen(true)
                        }}
                      >
                        编辑
                      </Button>,
                    ]}
                  >
                    <List.Item.Meta
                      title={
                        <span>
                          {interview.companyName}
                          <Tag
                            style={{ marginLeft: 8 }}
                            color={INTERVIEW_TYPE_COLORS[interview.interviewType] ?? 'blue'}
                          >
                            {interview.round ? `第 ${interview.round} 轮 · ` : ''}
                            {interview.interviewType}
                          </Tag>
                        </span>
                      }
                      description={
                        <span>
                          {formatDateTime(interview.scheduledAt)} · {interview.format}
                          <br />
                          {interview.location ?? '地点待定'}
                          <br />
                          <a onClick={() => router.push(`/applications/${interview.applicationId}`)}>
                            查看岗位
                          </a>
                        </span>
                      }
                    />
                  </List.Item>
                )}
              />
            )}
          </Card>
        </Col>
      </Row>

      <InterviewDrawer
        open={drawerOpen}
        interview={editing}
        applications={applications}
        onClose={() => setDrawerOpen(false)}
        onSaved={reloadAll}
      />
    </div>
  )
}
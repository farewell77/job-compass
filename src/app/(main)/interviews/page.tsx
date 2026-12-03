'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { App, Button, Popconfirm, Select, Skeleton, Space, Table, Tag, Tooltip } from 'antd'
import type { TableProps } from 'antd'
import { PlusOutlined, ReloadOutlined } from '@ant-design/icons'
import { api } from '@/lib/api-client'
import { INTERVIEW_TYPE_COLORS } from '@/lib/constants'
import { formatDateTime } from '@/lib/format'
import { PageHeader } from '@/components/common/page-header'
import { EmptyState } from '@/components/common/empty-state'
import { ErrorState } from '@/components/common/error-state'
import { InterviewDrawer } from '@/components/interviews/interview-drawer'
import { useAsync } from '@/hooks/use-async'
import type { Application, Interview, ListApplicationsResult } from '@/types'

type InterviewRow = Interview & { companyName: string; jobTitle: string }

const ALL = '全部'

export default function InterviewsPage() {
  const router = useRouter()
  const { message } = App.useApp()
  const [filterApp, setFilterApp] = useState(ALL)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [editing, setEditing] = useState<Interview | null>(null)

  const applicationsState = useAsync<ListApplicationsResult>(
    () => api.get<ListApplicationsResult>('/api/applications', { page: 1, pageSize: 50 }),
    'interviews-applications',
  )

  const interviewKey = `interviews|${filterApp}`
  const interviewsState = useAsync<InterviewRow[]>(
    () =>
      api.get<InterviewRow[]>(
        '/api/interviews',
        filterApp === ALL ? {} : { applicationId: filterApp },
      ),
    interviewKey,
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

  function reloadAll(): void {
    interviewsState.refetch()
    applicationsState.refetch()
  }

  async function handleDelete(id: string): Promise<void> {
    try {
      await api.delete(`/api/interviews/${id}`)
      message.success('面试记录已删除')
      interviewsState.refetch()
    } catch (error) {
      message.error(error instanceof Error ? error.message : '删除失败')
    }
  }

  const columns: TableProps<InterviewRow>['columns'] = [
    {
      title: '公司 / 岗位',
      dataIndex: 'companyName',
      width: 200,
      render: (_value, record) => (
        <div>
          <div style={{ fontWeight: 600 }}>{record.companyName}</div>
          <div style={{ fontSize: 12, color: '#8c8c8c' }}>{record.jobTitle}</div>
        </div>
      ),
    },
    {
      title: '轮次 / 类型',
      dataIndex: 'interviewType',
      width: 140,
      render: (value: string, record) => (
        <Space size={4}>
          {record.round ? <Tag>{`第 ${record.round} 轮`}</Tag> : null}
          <Tag color={INTERVIEW_TYPE_COLORS[value] ?? 'blue'}>{value}</Tag>
        </Space>
      ),
    },
    {
      title: '时间',
      dataIndex: 'scheduledAt',
      width: 160,
      render: (value: string) => formatDateTime(value),
    },
    { title: '时长', dataIndex: 'duration', width: 90, render: (value: number | null) => (value ? `${value} 分钟` : '—') },
    { title: '形式', dataIndex: 'format', width: 80 },
    {
      title: '地点 / 链接',
      dataIndex: 'location',
      width: 220,
      ellipsis: true,
      render: (value: string | null) => value ?? '—',
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 100,
      render: (value: string) => <Tag color={value === '待确认' ? 'gold' : value === '已取消' ? 'default' : 'blue'}>{value}</Tag>,
    },
    {
      title: '结果',
      dataIndex: 'result',
      width: 90,
      render: (value: string | null) =>
        value ? <Tag color={value === '通过' ? 'green' : value === '未通过' ? 'red' : 'gold'}>{value}</Tag> : '—',
    },
    {
      title: '复盘笔记',
      dataIndex: 'feedback',
      width: 220,
      ellipsis: { showTitle: false },
      render: (value: string | null) =>
        value ? (
          <Tooltip title={value} placement="topLeft">
            <span style={{ color: '#595959' }}>{value}</span>
          </Tooltip>
        ) : (
          '—'
        ),
    },
    {
      title: '操作',
      key: 'actions',
      width: 170,
      fixed: 'right',
      render: (_value, record) => (
        <Space size={4}>
          <Button type="link" size="small" onClick={() => router.push(`/applications/${record.applicationId}`)}>
            岗位
          </Button>
          <Button
            type="link"
            size="small"
            onClick={() => {
              setEditing(record)
              setDrawerOpen(true)
            }}
          >
            编辑
          </Button>
          <Popconfirm
            title="删除面试记录"
            okText="删除"
            cancelText="取消"
            okButtonProps={{ danger: true }}
            onConfirm={() => void handleDelete(record.id)}
          >
            <Button type="link" size="small" danger>
              删除
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        title="面试列表"
        description="一个岗位可挂多场面试，记录每一轮的时间、形式与复盘结果"
        extra={
          <>
            <Button icon={<ReloadOutlined />} onClick={reloadAll} aria-label="刷新面试列表">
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
          </>
        }
      />

      <div className="filter-bar">
        <Select
          style={{ width: 280 }}
          value={filterApp}
          onChange={setFilterApp}
          showSearch
          optionFilterProp="label"
          options={[
            { label: '全部岗位', value: ALL },
            ...applications.map((item) => ({
              label: `${item.companyName} · ${item.jobTitle}`,
              value: item.id,
            })),
          ]}
        />
      </div>

      {interviewsState.error ? (
        <ErrorState message={interviewsState.error} onRetry={interviewsState.refetch} />
      ) : interviewsState.loading && !interviewsState.data ? (
        <Skeleton active paragraph={{ rows: 8 }} />
      ) : (
        <Table<InterviewRow>
          rowKey="id"
          columns={columns}
          dataSource={interviewsState.data ?? []}
          loading={interviewsState.loading}
          scroll={{ x: 1500 }}
          locale={{
            emptyText: (
              <EmptyState
                title="还没有面试安排"
                description="收到面试通知后，可粘贴邮件自动创建，或在这里手动新增"
                action={
                  <Button
                    type="primary"
                    onClick={() => {
                      setEditing(null)
                      setDrawerOpen(true)
                    }}
                  >
                    新增面试
                  </Button>
                }
              />
            ),
          }}
          pagination={{ pageSize: 10, showTotal: (total) => `共 ${total} 场面试` }}
        />
      )}

      <InterviewDrawer
        open={drawerOpen}
        interview={editing}
        applicationId={filterApp === ALL ? undefined : filterApp}
        lockApplication={filterApp !== ALL}
        applications={applications}
        onClose={() => setDrawerOpen(false)}
        onSaved={reloadAll}
      />
    </div>
  )
}
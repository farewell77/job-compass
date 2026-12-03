'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { App, Button, Input, Popconfirm, Select, Skeleton, Space, Table, Tag } from 'antd'
import type { TableProps } from 'antd'
import { PlusOutlined, ReloadOutlined, SearchOutlined } from '@ant-design/icons'
import { useRouter } from 'next/navigation'
import { api } from '@/lib/api-client'
import { APP_STATUS, parseHistory } from '@/lib/status'
import { PAGE_SIZE_OPTIONS } from '@/lib/constants'
import { getChannelOptions } from '@/lib/channels'
import { formatDate, formatShortDate, parseTags } from '@/lib/format'
import { PageHeader } from '@/components/common/page-header'
import { EmptyState } from '@/components/common/empty-state'
import { ErrorState } from '@/components/common/error-state'
import { StatusTag } from '@/components/common/status-tag'
import { NewAppDrawer } from '@/components/applications/new-app-drawer'
import { useAsync } from '@/hooks/use-async'
import type { Application, ApplicationListItem, ListApplicationsResult } from '@/types'

const ALL = '全部'

export default function ApplicationsPage() {
  const router = useRouter()
  const { message } = App.useApp()
  const [keyword, setKeyword] = useState('')
  const [debouncedKeyword, setDebouncedKeyword] = useState('')
  const [status, setStatus] = useState<string>(ALL)
  const [channel, setChannel] = useState<string>(ALL)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [editing, setEditing] = useState<Application | null>(null)
  const [channelOptions, setChannelOptions] = useState<string[]>([])

  useEffect(() => {
    setChannelOptions(getChannelOptions())
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedKeyword(keyword.trim())
      setPage(1)
    }, 350)
    return () => clearTimeout(timer)
  }, [keyword])

  const key = `${debouncedKeyword}|${status}|${channel}|${page}|${pageSize}`
  const { data, loading, error, refetch } = useAsync<ListApplicationsResult>(
    () =>
      api.get<ListApplicationsResult>('/api/applications', {
        q: debouncedKeyword,
        status: status === ALL ? '' : status === 'Offer' ? 'Offer,已接受' : status,
        channel: channel === ALL ? '' : channel,
        page,
        pageSize,
      }),
    key,
  )


  async function handleDelete(id: string): Promise<void> {
    try {
      await api.delete(`/api/applications/${id}`)
      message.success('岗位已删除')
      refetch()
    } catch (reason) {
      message.error(reason instanceof Error ? reason.message : '删除失败')
    }
  }

  const columns: TableProps<ApplicationListItem>['columns'] = [
    {
      title: '公司 / 岗位',
      dataIndex: 'companyName',
      width: 220,
      render: (_value, record) => (
        <div>
          <Link href={`/applications/${record.id}`} style={{ fontWeight: 600, color: '#1677ff' }}>
            {record.companyName}
          </Link>
          <div style={{ color: '#8c8c8c', fontSize: 12, marginTop: 2 }}>{record.jobTitle}</div>
          {parseTags(record.tags).length > 0 ? (
            <div style={{ marginTop: 6 }}>
              {parseTags(record.tags).map((tag) => (
                <Tag key={tag} color="blue" style={{ fontSize: 11 }}>
                  {tag}
                </Tag>
              ))}
            </div>
          ) : null}
        </div>
      ),
    },
    { title: '渠道', dataIndex: 'channel', width: 110 },
    {
      title: '状态',
      dataIndex: 'status',
      width: 150,
      render: (value: string, record) => {
        const reachedOffer = parseHistory(record.statusHistory).some(
          (item) => item.status === 'Offer',
        )
        return (
          <Space size={4} wrap>
            {reachedOffer && value !== 'Offer' ? (
              <Tag color="green" style={{ marginInlineEnd: 0 }}>
                Offer
              </Tag>
            ) : null}
            <StatusTag status={value} />
          </Space>
        )
      },
    },
    { title: '地点', dataIndex: 'location', width: 100, render: (value: string | null) => value ?? '—' },
    { title: '薪资', dataIndex: 'salaryRange', width: 110, render: (value: string | null) => value ?? '—' },
    {
      title: '面试',
      dataIndex: 'interviewCount',
      width: 90,
      render: (value: number, record) =>
        record.nextInterviewAt ? `${value} 场 · ${formatShortDate(record.nextInterviewAt)}` : value > 0 ? `${value} 场` : '—',
    },
    {
      title: '更新时间',
      dataIndex: 'updatedAt',
      width: 120,
      render: (value: string) => formatDate(value),
    },
    {
      title: '操作',
      key: 'actions',
      width: 150,
      fixed: 'right',
      render: (_value, record) => (
        <Space size={4}>
          <Button type="link" size="small" onClick={() => router.push(`/applications/${record.id}`)}>
            详情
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
            title="删除岗位"
            description="关联的面试记录与 AI 题库会一并删除，且不可恢复。"
            okText="确认删除"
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
        title="岗位列表"
        description="统一管理多渠道投递，支持关键词搜索、状态与渠道筛选"
        extra={
          <>
            <Button icon={<ReloadOutlined />} onClick={refetch} aria-label="刷新列表">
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
              新增岗位
            </Button>
          </>
        }
      />

      <div className="filter-bar">
        <Input
          className="filter-bar__search"
          allowClear
          prefix={<SearchOutlined />}
          placeholder="搜索公司或岗位名称"
          value={keyword}
          maxLength={50}
          onChange={(event) => setKeyword(event.target.value)}
        />
        <Select
          style={{ width: 140 }}
          value={status}
          onChange={(value) => {
            setStatus(value)
            setPage(1)
          }}
          options={[ALL, ...APP_STATUS].map((item) => ({ label: item === ALL ? '全部状态' : item, value: item }))}
        />
        <Select
          style={{ width: 140 }}
          value={channel}
          onChange={(value) => {
            setChannel(value)
            setPage(1)
          }}
          onDropdownVisibleChange={(open) => {
            if (open) setChannelOptions(getChannelOptions())
          }}
          options={[ALL, ...channelOptions].map((item) => ({
            label: item === ALL ? '全部渠道' : item,
            value: item,
          }))}
        />
      </div>

      {error ? (
        <ErrorState message={error} onRetry={refetch} />
      ) : loading && !data ? (
        <Skeleton active paragraph={{ rows: 8 }} />
      ) : (
        <Table<ApplicationListItem>
          rowKey="id"
          columns={columns}
          dataSource={data?.items ?? []}
          loading={loading}
          scroll={{ x: 1080 }}
          locale={{
            emptyText: (
              <EmptyState
                title="还没有投递记录"
                description="点击右上角新增岗位，开始记录你的求职投递"
                action={
                  <Button
                    type="primary"
                    onClick={() => {
                      setEditing(null)
                      setDrawerOpen(true)
                    }}
                  >
                    新增岗位
                  </Button>
                }
              />
            ),
          }}
          pagination={{
            current: data?.page ?? page,
            pageSize: data?.pageSize ?? pageSize,
            total: data?.total ?? 0,
            showSizeChanger: true,
            pageSizeOptions: PAGE_SIZE_OPTIONS.map(String),
            showTotal: (total) => `共 ${total} 条`,
            onChange: (nextPage, nextSize) => {
              setPage(nextPage)
              setPageSize(nextSize)
            },
          }}
        />
      )}

      <NewAppDrawer
        open={drawerOpen}
        application={editing}
        onClose={() => setDrawerOpen(false)}
        onSaved={() => refetch()}
      />
    </div>
  )
}
'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { App, Button, Col, Popconfirm, Row, Skeleton, Space } from 'antd'
import { ArrowLeftOutlined, DeleteOutlined, EditOutlined, RobotOutlined } from '@ant-design/icons'
import { api } from '@/lib/api-client'
import { PageHeader } from '@/components/common/page-header'
import { ErrorState } from '@/components/common/error-state'
import { StatusTag } from '@/components/common/status-tag'
import { ApplicationInfoCard } from '@/components/applications/application-info-card'
import { StatusTimeline } from '@/components/applications/status-timeline'
import { StatusChanger } from '@/components/applications/status-changer'
import { InterviewListCard } from '@/components/applications/interview-list-card'
import { PrepEntryCard } from '@/components/applications/prep-entry-card'
import { NewAppDrawer } from '@/components/applications/new-app-drawer'
import { useAsync } from '@/hooks/use-async'
import type { ApplicationDetail } from '@/types'

export function ApplicationDetailView({ id }: { id: string }) {
  const router = useRouter()
  const { message } = App.useApp()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const { data, loading, error, refetch } = useAsync<ApplicationDetail>(
    () => api.get<ApplicationDetail>(`/api/applications/${id}`),
    id,
  )

  if (error) {
    return (
      <div>
        <PageHeader
          title="岗位详情"
          extra={
            <Button icon={<ArrowLeftOutlined />} onClick={() => router.push('/applications')}>
              返回列表
            </Button>
          }
        />
        <ErrorState message={error} onRetry={refetch} />
      </div>
    )
  }

  if (loading && !data) {
    return <Skeleton active paragraph={{ rows: 10 }} />
  }

  if (!data) {
    return <ErrorState message="岗位不存在或已被删除" onRetry={refetch} />
  }

  const { application, interviews, prepQuestion } = data

  async function handleStatusChange(to: string, note: string): Promise<void> {
    await api.patch(`/api/applications/${id}/status`, { to, note })

    refetch()
  }

  async function handleDelete(): Promise<void> {
    try {
      await api.delete(`/api/applications/${id}`)
      message.success('岗位已删除')
      router.push('/applications')
    } catch (reason) {
      message.error(reason instanceof Error ? reason.message : '删除失败')
    }
  }

  return (
    <div>
      <PageHeader
        title={`${application.companyName} · ${application.jobTitle}`}
        description={`渠道：${application.channel}　投递时间：${application.appliedAt ? '已投递' : '尚未投递'}`}
        extra={
          <Space wrap>
            <Button icon={<ArrowLeftOutlined />} onClick={() => router.push('/applications')}>
              返回
            </Button>
            <StatusChanger current={application.status} onChanged={handleStatusChange} />
            <Button icon={<EditOutlined />} onClick={() => setDrawerOpen(true)}>
              编辑
            </Button>
            <Button icon={<RobotOutlined />} onClick={() => router.push(`/ai-prep/${id}`)}>
              AI 备战
            </Button>
            <Popconfirm
              title="删除岗位"
              description="关联面试与题库会一并删除，不可恢复。"
              okText="确认删除"
              cancelText="取消"
              okButtonProps={{ danger: true }}
              onConfirm={() => void handleDelete()}
            >
              <Button danger icon={<DeleteOutlined />}>
                删除
              </Button>
            </Popconfirm>
          </Space>
        }
      />

      <div style={{ marginBottom: 16 }}>
        <StatusTag status={application.status} />
      </div>

      <Row gutter={16}>
        <Col xs={24} lg={16}>
          <ApplicationInfoCard application={application} />
          <InterviewListCard interviews={interviews} onManage={() => router.push('/interviews')} />
          <PrepEntryCard prepQuestion={prepQuestion} onOpen={() => router.push(`/ai-prep/${id}`)} />
        </Col>
        <Col xs={24} lg={8}>
          <div style={{ background: '#fff', borderRadius: 8, padding: 16, border: '1px solid #eef0f4' }}>
            <div style={{ fontWeight: 600, marginBottom: 16 }}>状态时间线</div>
            <StatusTimeline raw={application.statusHistory} />
          </div>
        </Col>
      </Row>

      <NewAppDrawer
        open={drawerOpen}
        application={application}
        onClose={() => setDrawerOpen(false)}
        onSaved={() => refetch()}
      />
    </div>
  )
}
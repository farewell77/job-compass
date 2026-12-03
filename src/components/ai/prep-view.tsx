'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Alert, App, Button, Card, Col, Empty, Row, Skeleton, Space, Tabs, Tag, Tooltip } from 'antd'
import { ArrowLeftOutlined, InfoCircleOutlined, ReloadOutlined, RobotOutlined } from '@ant-design/icons'
import { api } from '@/lib/api-client'
import { PageHeader } from '@/components/common/page-header'
import { ErrorState } from '@/components/common/error-state'
import { QuestionCard } from '@/components/ai/question-card'
import { StatusTag } from '@/components/common/status-tag'
import { parsePrepPayload, prepPayloadSchema, type PrepPayload } from '@/lib/validators/prep'
import { useAsync } from '@/hooks/use-async'
import type { ApplicationDetail, User } from '@/types'

const DIFFICULTY_COLOR: Record<string, string> = {
  简单: 'green',
  中等: 'gold',
  困难: 'red',
}

interface GenerateResult extends PrepPayload {
  fallback?: boolean
}

export function PrepView({ applicationId }: { applicationId: string }) {
  const router = useRouter()
  const { message, modal } = App.useApp()
  const [payload, setPayload] = useState<PrepPayload | null>(null)
  const [fallback, setFallback] = useState(false)
  const [generating, setGenerating] = useState(false)

  const { data, loading, error, refetch } = useAsync<ApplicationDetail>(
    () => api.get<ApplicationDetail>(`/api/applications/${applicationId}`),
    `prep-${applicationId}`,
  )

  const profileState = useAsync<{ user: User }>(
    () => api.get<{ user: User }>('/api/auth/me'),
    'prep-profile',
  )

  useEffect(() => {
    if (data?.prepQuestion) {
      setPayload(parsePrepPayload(data.prepQuestion.questions))
    }
  }, [data])

  async function handleGenerate(): Promise<void> {
    setGenerating(true)
    try {
      const result = await api.post<GenerateResult>('/api/ai/generate-questions', { applicationId })
      const parsed = prepPayloadSchema.safeParse(result)
      if (!parsed.success) {
        message.error('AI 输出格式异常，请稍后重试')
        return
      }
      setPayload(parsed.data)
      setFallback(Boolean(result.fallback))
      message.success('面试题已生成')
      refetch()
    } catch (reason) {
      message.error(reason instanceof Error ? reason.message : '生成失败，请稍后重试')
    } finally {
      setGenerating(false)
    }
  }

  function confirmRegenerate(): void {
    if (!payload) {
      void handleGenerate()
      return
    }
    modal.confirm({
      title: '重新生成面试题',
      content: '会基于当前职位描述与简历重新生成 10 道题，历史记录保留在数据库中，展示最新一条。',
      okText: '重新生成',
      cancelText: '取消',
      onOk: () => handleGenerate(),
    })
  }

  if (error) {
    return (
      <div>
        <PageHeader title="AI 面试备战" />
        <ErrorState message={error} onRetry={refetch} />
      </div>
    )
  }

  if (loading && !data) {
    return (
      <div>
        <PageHeader title="AI 面试备战" />
        <Skeleton active paragraph={{ rows: 12 }} />
      </div>
    )
  }

  if (!data) {
    return <ErrorState message="岗位不存在" onRetry={refetch} />
  }

  const { application } = data

  const tabs = payload
    ? [
        {
          key: 'tech',
          label: `技术题（${payload.techQuestions.length}）`,
          children: payload.techQuestions.map((item, index) => (
            <QuestionCard
              key={`${item.question}-${index}`}
              index={index + 1}
              title={item.question}
              tags={
                <Space size={4} wrap>
                  <Tag color="blue">{item.category}</Tag>
                  <Tag color={DIFFICULTY_COLOR[item.difficulty] ?? 'default'}>{item.difficulty}</Tag>
                </Space>
              }
              answerGuide={item.answerGuide}
              example={item.example}
            />
          )),
        },
        {
          key: 'project',
          label: `项目题（${payload.projectQuestions.length}）`,
          children: payload.projectQuestions.map((item, index) => (
            <QuestionCard
              key={`${item.question}-${index}`}
              index={index + 1}
              title={item.question}
              tags={<Tag color="orange" style={{ whiteSpace: 'normal', wordBreak: 'break-word', height: 'auto', lineHeight: 1.6, maxWidth: '100%' }}>{item.context}</Tag>}
              answerGuide={item.answerGuide}
              example={item.example}
            />
          )),
        },
        {
          key: 'behavior',
          label: `行为题（${payload.behaviorQuestions.length}）`,
          children: payload.behaviorQuestions.map((item, index) => (
            <QuestionCard
              key={`${item.question}-${index}`}
              index={index + 1}
              title={item.question}
              tags={
                <div style={{ position: 'relative', display: 'inline-block', maxWidth: '100%' }}>
                  <Tag color="purple" style={{ whiteSpace: 'normal', wordBreak: 'break-word', height: 'auto', lineHeight: 1.6, maxWidth: '100%' }}>{item.starHint}</Tag>
                  {index === 0 ? (
                    <Tooltip
                      placement="top"
                      title={
                        <div style={{ lineHeight: 1.7 }}>
                          <div>S = Situation 情境：什么背景、发生了什么问题</div>
                          <div>T = Task 任务：你的职责或目标是什么</div>
                          <div>A = Action 行动：你具体做了哪些事</div>
                          <div>R = Result 结果：最终取得了什么成效</div>
                        </div>
                      }
                    >
                      <span
                        role="img"
                        aria-label="STAR 结构说明"
                        style={{
                          position: 'absolute',
                          top: -7,
                          right: -7,
                          width: 18,
                          height: 18,
                          borderRadius: '50%',
                          display: 'inline-grid',
                          placeItems: 'center',
                          background: '#f2f5f9',
                          border: '1px solid #c9d3e0',
                          color: '#7a8fa6',
                          fontSize: 11,
                          fontWeight: 600,
                          lineHeight: 1,
                          cursor: 'help',
                          userSelect: 'none',
                        }}
                      >
                        !
                      </span>
                    </Tooltip>
                  ) : null}
                </div>
              }
              answerGuide={item.answerGuide}
              example={item.example}
            />
          )),
        },
      ]
    : []

  return (
    <div>
      <PageHeader
        title="AI 面试备战"
        description={`${application.companyName} · ${application.jobTitle}`}
        extra={
          <Space wrap>
            <Button icon={<ArrowLeftOutlined />} onClick={() => router.push(`/applications/${applicationId}`)}>
              返回岗位
            </Button>
            <Button
              type="primary"
              icon={payload ? <ReloadOutlined /> : <RobotOutlined />}
              loading={generating}
              onClick={confirmRegenerate}
            >
              {payload ? '重新生成' : '生成 10 道题'}
            </Button>
          </Space>
        }
      />

      <div style={{ marginBottom: 12 }}>
        <StatusTag status={application.status} />
      </div>

      {fallback ? (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 16 }}
          message="网络繁忙，已展示通用题库"
          description="本次生成未获取到模型结果，展示的是内置 10 道通用题。可稍后点击「重新生成」。"
        />
      ) : null}

      {profileState.data && !profileState.data.user.resumeText ? (
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
          message="简历为空，本次仅按职位描述出题"
          description="前往个人中心补充简历全文，可让题目更贴合你的项目经历。"
        />
      ) : null}

      {!data.application.jdText ? (
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
          message="职位描述为空，题目可能偏通用"
          description="在岗位详情中补充职位描述后重新生成，效果更好。"
        />
      ) : null}

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={16}>
          <Card>
            {generating ? (
              <Skeleton active paragraph={{ rows: 12 }} />
            ) : payload ? (
              <>
                <div className="prep-disclaimer">
                  <InfoCircleOutlined />
                  题目由 AI 根据职位描述与简历生成，仅供参考，请结合真实经历准备。
                </div>
                <div className="prep-questions-scroll">
                  <Tabs items={tabs} />
                </div>
              </>
            ) : (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={
                  <div style={{ color: '#8c8c8c', fontSize: 13 }}>
                    还没有生成面试题
                    <div style={{ marginTop: 4 }}>将根据职位描述与你的简历生成 5 技术 + 3 项目 + 2 行为题</div>
                  </div>
                }
              >
                <Button type="primary" icon={<RobotOutlined />} loading={generating} onClick={confirmRegenerate}>
                  生成 10 道题
                </Button>
              </Empty>
            )}
          </Card>
        </Col>

        <Col xs={24} lg={8}>
          <Card title="面试小贴士" style={{ marginBottom: 16 }}>
            {generating ? (
              <Skeleton active paragraph={{ rows: 4 }} />
            ) : payload ? (
              <div style={{ fontSize: 13, color: '#595959', lineHeight: 1.8 }}>{payload.prepTip}</div>
            ) : (
              <div style={{ color: '#bfbfbf', fontSize: 13 }}>生成题目后显示</div>
            )}
          </Card>

          <Card title="常见坑位">
            {generating ? (
              <Skeleton active paragraph={{ rows: 5 }} />
            ) : payload ? (
              <ul style={{ margin: 0, paddingLeft: 20, fontSize: 13, color: '#595959', lineHeight: 2 }}>
                {payload.pitfalls.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            ) : (
              <div style={{ color: '#bfbfbf', fontSize: 13 }}>生成题目后显示</div>
            )}
          </Card>
        </Col>
      </Row>
    </div>
  )
}
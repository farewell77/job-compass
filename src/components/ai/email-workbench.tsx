'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { App, Button, Card, Col, Empty, Result, Row, Skeleton, Space, Tag } from 'antd'
import { CheckCircleOutlined, ReloadOutlined } from '@ant-design/icons'
import { api } from '@/lib/api-client'
import { useImageRecognition } from '@/hooks/use-image-recognition'
import { canTransition, isAppStatus } from '@/lib/status'
import type { AppStatus } from '@/lib/status'
import { PageHeader } from '@/components/common/page-header'
import { EmailInput } from '@/components/ai/email-input'
import type { EmailInputMode } from '@/components/ai/email-input'
import { ParseResultPanel } from '@/components/ai/parse-result-panel'
import type { ConfirmValues } from '@/components/ai/parse-result-panel'
import type { Application, EmailType, Interview, ParseEmailResponse } from '@/types'

const VISION_ENABLED = process.env.NEXT_PUBLIC_VISION_ENABLED !== 'false'

interface ConfirmOutcome {
  applicationId: string
  notes: string[]
}

function typeToStatus(type: EmailType): AppStatus | null {
  if (type === '面试通知') return '面试中'
  if (type === '笔试通知') return '笔试'
  if (type === '拒信') return '已拒绝'
  if (type === 'Offer通知') return 'Offer'
  return null
}

export function EmailWorkbench() {
  const router = useRouter()
  const { message } = App.useApp()
  const [mode, setMode] = useState<EmailInputMode>('text')
  const [emailText, setEmailText] = useState('')
  const [parsing, setParsing] = useState(false)
  const [response, setResponse] = useState<ParseEmailResponse | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [outcome, setOutcome] = useState<ConfirmOutcome | null>(null)
  const [parseSeq, setParseSeq] = useState(0)

  const {
    image,
    text: imageText,
    compressing: imageBusy,
    reparsing: reparseBusy,
    error: imageError,
    setText: setImageText,
    clearError: clearImageError,
    selectFile: selectImage,
    retry: retryImage,
    reparse: reparseImage,
    reset: resetImage,
  } = useImageRecognition({
    onParsed: (next) => {
      setOutcome(null)
      applyResponse(next)
    },
    onWarn: (text) => message.warning(text),
  })

  function applyResponse(next: ParseEmailResponse): void {
    setResponse(next)
    setParseSeq((value) => value + 1)
    if (next.result.type === '无法识别') {
      message.warning('未能识别邮件类型，请核对后手动录入')
    } else if (next.result.confidence < 0.6) {
      message.warning('置信度较低，请逐项核对后再确认')
    }
  }

  async function handleParse(): Promise<void> {
    setParsing(true)
    setOutcome(null)
    try {
      const result = await api.post<ParseEmailResponse>('/api/ai/parse-email', { emailText })
      applyResponse(result)
    } catch (error) {
      message.error(error instanceof Error ? error.message : '识别失败，请稍后重试')
    } finally {
      setParsing(false)
    }
  }

  function handleModeChange(next: EmailInputMode): void {
    if (next === mode) return
    setMode(next)
    clearImageError()
    setOutcome(null)
    setResponse(null)
  }

  async function handleConfirm(values: ConfirmValues): Promise<void> {
    if (!response) return
    setSubmitting(true)
    const notes: string[] = []

    try {
      let applicationId = values.applicationId
      let currentStatus: string | undefined

      if (applicationId === '__create__') {
        const created = await api.post<Application>('/api/applications', {
          companyName: values.companyName,
          jobTitle: values.jobTitle,
          channel: '其他',
          jdText: '',
          location: values.location ?? '',
        })
        applicationId = created.id
        currentStatus = created.status
        notes.push('已新建岗位')
      } else {
        currentStatus = response.candidates.find(
          (item) => item.applicationId === applicationId,
        )?.status
      }

      const target = typeToStatus(response.result.type)
      if (target && currentStatus && currentStatus !== target && isAppStatus(currentStatus) && isAppStatus(target)) {
        if (canTransition(currentStatus, target)) {
          await api.patch(`/api/applications/${applicationId}/status`, {
            to: target,
            note: '邮件识别自动更新',
          })
          notes.push(`状态更新为「${target}」`)
        } else if (currentStatus === '待投递' && canTransition('待投递', '已投递')) {
          await api.patch(`/api/applications/${applicationId}/status`, {
            to: '已投递',
            note: '邮件识别自动补充投递状态',
          })
          if (canTransition('已投递', target)) {
            await api.patch(`/api/applications/${applicationId}/status`, {
              to: target,
              note: '邮件识别自动更新',
            })
            notes.push(`状态更新为「${target}」`)
          }
        } else {
          notes.push(`状态未变更：${currentStatus} 不能直接变为 ${target}`)
        }
      }

      const needInterview = response.result.type === '面试通知' || response.result.type === '笔试通知'
      if (needInterview && values.scheduledAt) {
        const interviewType =
          response.result.type === '笔试通知'
            ? '笔试'
            : response.result.roundLabel === 'HR面'
              ? 'HR面'
              : '技术面'
        const scheduledAt = values.scheduledAt.toISOString()
        const payload = {
          applicationId,
          round: values.round ?? null,
          interviewType,
          scheduledAt,
          duration: response.result.type === '笔试通知' ? 90 : 45,
          format: values.format,
          location: values.location?.trim() || undefined,
          status: '待确认',
        }

        let overwritten = false
        if (values.overwrite) {
          const existing = await api.get<Interview[]>('/api/interviews', { applicationId })
          const matched = existing
            .filter(
              (item) =>
                item.interviewType === interviewType &&
                (item.round ?? null) === (values.round ?? null),
            )
            .sort(
              (a, b) =>
                Math.abs(new Date(a.scheduledAt).getTime() - new Date(scheduledAt).getTime()) -
                Math.abs(new Date(b.scheduledAt).getTime() - new Date(scheduledAt).getTime()),
            )[0]

          if (matched) {
            await api.put(`/api/interviews/${matched.id}`, payload)
            overwritten = true
          }
        }

        if (!overwritten) {
          await api.post('/api/interviews', payload)
        }
        notes.push(overwritten ? `已覆盖${interviewType}记录` : `已创建${interviewType}记录`)
      }

      setOutcome({ applicationId, notes })
      message.success('已确认写入')
    } catch (error) {
      message.error(error instanceof Error ? error.message : '写入失败，请稍后重试')
    } finally {
      setSubmitting(false)
    }
  }

  function handleReset(): void {
    setEmailText('')
    setResponse(null)
    setOutcome(null)
    resetImage()
  }

  const busy = parsing || imageBusy || reparseBusy

  return (
    <div>
      <PageHeader
        title="AI智能识别"
        description="粘贴招聘邮件或上传截图，AI 提取公司、岗位、轮次、时间与会议链接，确认后自动更新岗位并创建面试"
        extra={<Tag color="blue">支持面试 / 笔试 / 拒信 / Offer</Tag>}
      />

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={10}>
          <EmailInput
            mode={mode}
            onModeChange={handleModeChange}
            value={emailText}
            onChange={setEmailText}
            onSubmit={() => void handleParse()}
            loading={parsing}
            visionEnabled={VISION_ENABLED}
            image={image}
            imageBusy={imageBusy}
            imageError={imageError}
            imageText={imageText}
            onImageTextChange={setImageText}
            onImageSelect={(file) => {
              setResponse(null)
              setOutcome(null)
              selectImage(file)
            }}
            onImageClear={handleReset}
            onImageRetry={() => {
              setResponse(null)
              retryImage()
            }}
            onReparseText={reparseImage}
            reparseBusy={reparseBusy}
          />
        </Col>

        <Col xs={24} lg={14}>
          {outcome ? (
            <Card>
              <Result
                status="success"
                title="已写入求职罗盘"
                subTitle={outcome.notes.join('；') || '已完成处理'}
                extra={[
                  <Button
                    key="view"
                    type="primary"
                    onClick={() => router.push(`/applications/${outcome.applicationId}`)}
                  >
                    查看岗位详情
                  </Button>,
                  <Button key="again" icon={<ReloadOutlined />} onClick={handleReset}>
                    继续识别下一封
                  </Button>,
                ]}
              />
            </Card>
          ) : response ? (
            <ParseResultPanel
              key={`${parseSeq}-${response.result.companyName ?? response.result.type}`}
              result={response.result}
              candidates={response.candidates}
              submitting={submitting}
              onConfirm={(values) => void handleConfirm(values)}
            />
          ) : busy ? (
            <Card>
              <Space direction="vertical" style={{ width: '100%' }} size={12}>
                <Tag color="processing">
                  {mode === 'image' ? '正在识别截图…' : 'AI 正在解析邮件…'}
                </Tag>
                <div style={{ color: '#8c8c8c', fontSize: 13 }}>
                  {mode === 'image'
                    ? '正在识别截图中的文字与岗位信息，通常 3–8 秒完成。'
                    : '正在识别邮件类型、公司、岗位、轮次与面试时间，通常 3–8 秒完成。'}
                </div>
                <Skeleton active paragraph={{ rows: 6 }} />
              </Space>
            </Card>
          ) : (
            <Card
              style={{ height: '100%' }}
              styles={{
                body: {
                  height: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                },
              }}
            >
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={
                  <div style={{ color: '#8c8c8c', fontSize: 13 }}>
                    {mode === 'image'
                      ? '左侧上传或粘贴截图后开始识别'
                      : '左侧粘贴邮件后点击「识别邮件内容」'}
                    <div style={{ marginTop: 8 }}>
                      识别结果会在这里展示，确认前你可以修改任意字段
                    </div>
                  </div>
                }
              >
                <Space direction="vertical" size={4} style={{ fontSize: 12, color: '#bfbfbf' }}>
                  <span>
                    <CheckCircleOutlined /> 自动匹配已有岗位，避免重复录入
                  </span>
                  <span>
                    <CheckCircleOutlined /> 拒信与 Offer 只更新状态，不会误建面试
                  </span>
                  <span>
                    <CheckCircleOutlined /> 确认写入前不会改动任何岗位或面试数据
                  </span>
                </Space>
              </Empty>
            </Card>
          )}
        </Col>
      </Row>
    </div>
  )
}
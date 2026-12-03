'use client'

import { useEffect, useMemo, useState } from 'react'
import {
  Alert,
  App,
  Button,
  Card,
  Checkbox,
  Col,
  DatePicker,
  Form,
  Input,
  Row,
  Select,
  Space,
  Tag,
} from 'antd'
import { CheckCircleOutlined, RobotOutlined } from '@ant-design/icons'
import dayjs, { type Dayjs } from 'dayjs'
import { INTERVIEW_FORMATS } from '@/lib/constants'
import type { EmailType, MatchCandidate, ParseEmailResult } from '@/types'

export interface ConfirmValues {
  companyName: string
  jobTitle: string
  applicationId: string
  scheduledAt?: Dayjs
  format: '线上' | '线下'
  location?: string
  round?: number
  overwrite?: boolean
}

interface ParseResultPanelProps {
  result: ParseEmailResult
  candidates: MatchCandidate[]
  submitting: boolean
  onConfirm: (values: ConfirmValues) => void
}

const TYPE_COLORS: Record<EmailType, string> = {
  面试通知: 'blue',
  笔试通知: 'purple',
  拒信: 'red',
  Offer通知: 'green',
  无法识别: 'default',
}

function typeHint(type: EmailType): string {
  if (type === '面试通知') return '将更新岗位状态为「面试中」，并自动创建一条面试记录。'
  if (type === '笔试通知') return '将更新岗位状态为「笔试」，如填写了时间会同时创建笔试记录。'
  if (type === '拒信') return '将更新岗位状态为「已拒绝」，不会创建面试。'
  if (type === 'Offer通知') return '将更新岗位状态为「Offer」，不会创建面试。'
  return '未能识别邮件类型，请手动录入岗位与面试信息。'
}

const CREATE_NEW = '__create__'

const FIELD_LABELS: Record<string, string> = {
  companyName: '公司',
  jobTitle: '岗位',
  applicationId: '关联岗位',
  scheduledAt: '面试 / 笔试时间',
  location: '地点或会议链接',
}

export function ParseResultPanel({ result, candidates, submitting, onConfirm }: ParseResultPanelProps) {
  const [form] = Form.useForm<ConfirmValues>()
  const { modal } = App.useApp()
  const [createNew, setCreateNew] = useState(false)
  const needInterview = result.type === '面试通知' || result.type === '笔试通知'

  const options = useMemo(() => {
    const list = candidates.map((item) => ({
      label: `${item.companyName} · ${item.jobTitle}（${item.status}）`,
      value: item.applicationId,
    }))
    list.push({ label: '新建岗位', value: CREATE_NEW })
    return list
  }, [candidates])

  useEffect(() => {
    const defaultApplicationId = candidates[0]?.applicationId ?? CREATE_NEW
    setCreateNew(defaultApplicationId === CREATE_NEW)
    form.setFieldsValue({
      companyName: result.companyName ?? '',
      jobTitle: result.jobTitle ?? '',
      applicationId: defaultApplicationId,
      scheduledAt: result.scheduledAt ? dayjs(result.scheduledAt) : undefined,
      format: result.format ?? '线上',
      location: result.location ?? undefined,
      round: result.round ?? undefined,
    })
  }, [form, result, candidates])

  const recognizedFields = [
    result.companyName ? '公司' : null,
    result.jobTitle ? '岗位' : null,
    result.scheduledAt ? '时间' : null,
    result.location ? '地点' : null,
  ].filter((item): item is string => Boolean(item))
  const missingFields = ['公司', '岗位', '时间', '地点'].filter(
    (item) => !recognizedFields.includes(item),
  )

  return (
    <Card
      title={
        <Space>
          <RobotOutlined style={{ color: '#1677ff' }} />
          识别结果
          <Tag color={TYPE_COLORS[result.type]}>{result.type}</Tag>
          {result.fallback ? <Tag color="orange">兜底结果</Tag> : <Tag color="cyan">AI 解析</Tag>}
        </Space>
      }
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          marginBottom: 16,
          fontSize: 12,
          color: '#8c8c8c',
        }}
      >
        <Tag
          color={missingFields.length === 0 ? 'green' : 'orange'}
          style={{ marginInlineEnd: 0 }}
        >
          {missingFields.length === 0 ? '关键信息已识别' : `待核对：${missingFields.join('、')}`}
        </Tag>
        <span>已识别 {recognizedFields.length}/4 项</span>
      </div>

      <Alert type="info" showIcon message={typeHint(result.type)} style={{ marginBottom: 16 }} />

      <Form<ConfirmValues>
        form={form}
        layout="vertical"
        requiredMark={false}
        onFinish={(values) => onConfirm(values)}
        onFinishFailed={({ errorFields }) => {
          const labels = errorFields.map(
            (field) => FIELD_LABELS[String(field.name[0])] ?? '必填项',
          )
          modal.warning({
            title: '还有信息没填完',
            content: `请补充：${Array.from(new Set(labels)).join('、')}`,
            okText: '去补充',
          })
        }}
      >
        <Row gutter={12}>
          <Col xs={24} sm={12}>
            <Form.Item
              label="公司"
              name="companyName"
              rules={[{ required: true, message: '请填写公司名称' }]}
            >
              <Input placeholder="公司名称" maxLength={40} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12}>
            <Form.Item
              label="岗位"
              name="jobTitle"
              rules={[{ required: true, message: '请填写岗位名称' }]}
            >
              <Input placeholder="岗位名称" maxLength={40} />
            </Form.Item>
          </Col>
        </Row>

        <Form.Item label="关联岗位" name="applicationId" rules={[{ required: true, message: '请选择关联岗位' }]}>
          <Select
            options={options}
            placeholder="选择要更新的岗位"
            onChange={(value) => setCreateNew(value === CREATE_NEW)}
          />
        </Form.Item>

        <div style={{ fontSize: 12, color: '#8c8c8c', marginTop: -8, marginBottom: 16 }}>
          {createNew
            ? '将新建一个「待投递」岗位，再按邮件类型推进状态。'
            : `已匹配 ${candidates.length} 个候选岗位，可切换。`}
        </div>

        {needInterview ? (
          <Row gutter={12}>
            <Col xs={24} sm={12}>
              <Form.Item
                label={result.type === '笔试通知' ? '笔试时间' : '面试时间'}
                name="scheduledAt"
                rules={[{ required: true, message: '请填写时间' }]}
              >
                <DatePicker showTime showNow={false} format="YYYY-MM-DD HH时mm分" style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item label="形式" name="format">
                <Select options={INTERVIEW_FORMATS.map((item) => ({ label: item, value: item }))} />
              </Form.Item>
            </Col>
            <Col xs={24}>
              <Form.Item
                label="地点 / 会议链接"
                name="location"
                rules={[{ required: true, message: '请填写地点或会议链接' }]}
              >
                <Input placeholder="会议链接或详细地址" maxLength={200} />
              </Form.Item>
            </Col>
          </Row>
        ) : null}

        {needInterview ? (
          <Form.Item name="overwrite" valuePropName="checked" style={{ marginBottom: 16 }}>
            <Checkbox>覆盖同岗位、同轮次的已有面试记录</Checkbox>
          </Form.Item>
        ) : null}

        <Button
          type="primary"
          size="large"
          block
          htmlType="submit"
          icon={<CheckCircleOutlined />}
          loading={submitting}
        >
          确认写入
        </Button>
      </Form>
    </Card>
  )
}
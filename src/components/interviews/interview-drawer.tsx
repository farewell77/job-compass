'use client'

import { useEffect, useState } from 'react'
import {
  App,
  Button,
  Col,
  DatePicker,
  Drawer,
  Form,
  Input,
  InputNumber,
  Row,
  Select,
  Space,
} from 'antd'
import dayjs, { type Dayjs } from 'dayjs'
import { api } from '@/lib/api-client'
import {
  INTERVIEW_FORMATS,
  INTERVIEW_RESULTS,
  INTERVIEW_STATUS,
  INTERVIEW_TYPES,
} from '@/lib/constants'
import type { Application, Interview } from '@/types'

export interface InterviewFormValues {
  applicationId: string
  interviewType: string
  round?: number
  scheduledAt: Dayjs
  duration?: number
  format: string
  location?: string
  status: string
  result?: string
  feedback?: string
}

interface InterviewDrawerProps {
  open: boolean
  interview?: Interview | null
  applicationId?: string
  lockApplication?: boolean
  applications: Pick<Application, 'id' | 'companyName' | 'jobTitle'>[]
  onClose: () => void
  onSaved: () => void
}

export function InterviewDrawer({
  open,
  interview,
  applicationId,
  lockApplication = false,
  applications,
  onClose,
  onSaved,
}: InterviewDrawerProps) {
  const { message } = App.useApp()
  const [form] = Form.useForm<InterviewFormValues>()
  const [submitting, setSubmitting] = useState(false)
  const editing = Boolean(interview)

  useEffect(() => {
    if (!open) return
    if (interview) {
      form.setFieldsValue({
        applicationId: interview.applicationId,
        interviewType: interview.interviewType,
        round: interview.round ?? undefined,
        scheduledAt: dayjs(interview.scheduledAt),
        duration: interview.duration ?? undefined,
        format: interview.format,
        location: interview.location ?? undefined,
        status: interview.status,
        result: interview.result ?? undefined,
        feedback: interview.feedback ?? undefined,
      })
      return
    }
    form.resetFields()
    form.setFieldsValue({
      applicationId,
      interviewType: '技术面',
      scheduledAt: dayjs().add(1, 'day').hour(14).minute(0).second(0),
      duration: 45,
      format: '线上',
      status: '待确认',
    })
  }, [open, interview, applicationId, form])

  async function handleSubmit(values: InterviewFormValues): Promise<void> {
    setSubmitting(true)
    try {
      const payload = {
        applicationId: values.applicationId,
        interviewType: values.interviewType,
        round: values.round ?? null,
        scheduledAt: values.scheduledAt.toISOString(),
        duration: values.duration ?? null,
        format: values.format,
        location: values.location?.trim() ?? '',
        status: values.status,
        result: values.result ?? null,
        feedback: values.feedback?.trim() ?? '',
      }
      if (interview) {
        await api.put(`/api/interviews/${interview.id}`, payload)
        message.success('面试记录已更新')
      } else {
        await api.post('/api/interviews', payload)
        message.success('面试已创建')
      }
      onSaved()
      onClose()
    } catch (error) {
      message.error(error instanceof Error ? error.message : '保存失败，请稍后重试')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Drawer
      title={editing ? '编辑面试' : '新增面试'}
      width={520}
      open={open}
      onClose={onClose}
      extra={
        <Space>
          <Button onClick={onClose}>取消</Button>
          <Button type="primary" loading={submitting} onClick={() => form.submit()}>
            保存
          </Button>
        </Space>
      }
    >
      <Form<InterviewFormValues> form={form} layout="vertical" requiredMark={false} onFinish={(values) => void handleSubmit(values)}>
        <Form.Item label="关联岗位" name="applicationId" rules={[{ required: true, message: '请选择岗位' }]}>
          <Select
            disabled={editing || (lockApplication && Boolean(applicationId))}
            showSearch
            optionFilterProp="label"
            placeholder="选择岗位"
            options={(lockApplication && applicationId
              ? applications.filter((item) => item.id === applicationId)
              : applications
            ).map((item) => ({
              label: `${item.companyName} · ${item.jobTitle}`,
              value: item.id,
            }))}
          />
        </Form.Item>

        <Row gutter={12}>
          <Col span={12}>
            <Form.Item label="面试类型" name="interviewType" rules={[{ required: true, message: '请选择类型' }]}>
              <Select options={INTERVIEW_TYPES.map((item) => ({ label: item, value: item }))} />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item label="轮次" name="round" extra="HR 面 / 笔试 / 群面可不填">
              <InputNumber min={1} max={5} style={{ width: '100%' }} placeholder="1 / 2 / 3" />
            </Form.Item>
          </Col>
        </Row>

        <Form.Item label="面试时间" name="scheduledAt" rules={[{ required: true, message: '请选择时间' }]}>
          <DatePicker showTime showNow={false} format="YYYY-MM-DD HH时mm分" style={{ width: '100%' }} />
        </Form.Item>

        <Row gutter={12}>
          <Col span={12}>
            <Form.Item label="时长（分钟）" name="duration">
              <InputNumber min={15} max={300} step={15} style={{ width: '100%' }} />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item label="形式" name="format" rules={[{ required: true, message: '请选择形式' }]}>
              <Select options={INTERVIEW_FORMATS.map((item) => ({ label: item, value: item }))} />
            </Form.Item>
          </Col>
        </Row>

        <Form.Item label="地点 / 会议链接" name="location">
          <Input placeholder="线上会议链接或线下地址" maxLength={200} />
        </Form.Item>

        <Row gutter={12}>
          <Col span={12}>
            <Form.Item label="状态" name="status">
              <Select options={INTERVIEW_STATUS.map((item) => ({ label: item, value: item }))} />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item label="结果" name="result">
              <Select
                allowClear
                placeholder="出结果后填写"
                options={INTERVIEW_RESULTS.map((item) => ({ label: item, value: item }))}
              />
            </Form.Item>
          </Col>
        </Row>

        <Form.Item label="复盘笔记" name="feedback">
          <Input.TextArea rows={4} maxLength={2000} showCount placeholder="面试官问了什么、哪里答得不好、下次怎么改进" />
        </Form.Item>
      </Form>
    </Drawer>
  )
}
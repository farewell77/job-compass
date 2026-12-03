'use client'

import { useEffect, useState } from 'react'
import { App, AutoComplete, Button, Drawer, Form, Input, Select, Space } from 'antd'
import { DeleteOutlined } from '@ant-design/icons'
import { api } from '@/lib/api-client'
import { addChannel, getChannelOptions, getCustomChannels, removeChannel } from '@/lib/channels'
import { TAG_OPTIONS } from '@/lib/constants'
import { parseTags } from '@/lib/format'
import type { Application } from '@/types'

interface NewAppDrawerProps {
  open: boolean
  application?: Application | null
  onClose: () => void
  onSaved: (application: Application) => void
}

interface ApplicationFormValues {
  companyName: string
  jobTitle: string
  channel: string
  location?: string
  salaryRange?: string
  tags?: string[]
  jdText?: string
  note?: string
}

export function NewAppDrawer({ open, application, onClose, onSaved }: NewAppDrawerProps) {
  const { message } = App.useApp()
  const [form] = Form.useForm<ApplicationFormValues>()
  const [submitting, setSubmitting] = useState(false)
  const [channelOptions, setChannelOptions] = useState<string[]>([])
  const [customChannels, setCustomChannels] = useState<string[]>([])
  const [newChannel, setNewChannel] = useState('')
  const editing = Boolean(application)

  useEffect(() => {
    if (!open) return
    setChannelOptions(getChannelOptions())
    setCustomChannels(getCustomChannels())
    if (application) {
      form.setFieldsValue({
        companyName: application.companyName,
        jobTitle: application.jobTitle,
        channel: application.channel,
        location: application.location ?? undefined,
        salaryRange: application.salaryRange ?? undefined,
        tags: parseTags(application.tags),
        jdText: application.jdText ?? undefined,
        note: application.note ?? undefined,
      })
    } else {
      form.resetFields()
    }
  }, [open, application, form])

  function handleAddChannel(): void {
    const value = newChannel.trim()
    if (!value) return
    addChannel(value)
    setChannelOptions(getChannelOptions())
    setCustomChannels(getCustomChannels())
    form.setFieldsValue({ channel: value })
    setNewChannel('')
  }

  function handleRemoveChannel(name: string): void {
    removeChannel(name)
    setChannelOptions(getChannelOptions())
    setCustomChannels(getCustomChannels())
    if (form.getFieldValue('channel') === name) {
      form.setFieldsValue({ channel: undefined })
    }
  }

  async function handleSubmit(values: ApplicationFormValues): Promise<void> {
    setSubmitting(true)
    try {
      const channel = values.channel.trim()
      const payload = {
        companyName: values.companyName.trim(),
        jobTitle: values.jobTitle.trim(),
        channel,
        location: values.location?.trim() ?? '',
        salaryRange: values.salaryRange?.trim() ?? '',
        tags: (values.tags ?? []).join(','),
        jdText: values.jdText?.trim() ?? '',
        note: values.note?.trim() ?? '',
      }
      const saved = application
        ? await api.put<Application>(`/api/applications/${application.id}`, payload)
        : await api.post<Application>('/api/applications', payload)
      addChannel(channel)
      setChannelOptions(getChannelOptions())
      message.success(editing ? '岗位已更新' : '岗位已创建')
      onSaved(saved)
      onClose()
    } catch (error) {
      message.error(error instanceof Error ? error.message : '保存失败，请稍后重试')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Drawer
      title={editing ? '编辑岗位' : '新增岗位'}
      width={520}
      open={open}
      onClose={onClose}
      destroyOnClose={false}
      extra={
        <Space>
          <Button onClick={onClose}>取消</Button>
          <Button type="primary" loading={submitting} onClick={() => form.submit()}>
            保存
          </Button>
        </Space>
      }
    >
      <Form<ApplicationFormValues>
        form={form}
        layout="vertical"
        requiredMark="optional"
        onFinish={(values) => void handleSubmit(values)}
      >
        <Form.Item
          label="公司名称"
          name="companyName"
          rules={[
            { required: true, message: '请输入公司名称' },
            { max: 40, message: '公司名称不超过 40 个字符' },
          ]}
        >
          <Input placeholder="例如：腾讯" maxLength={40} />
        </Form.Item>

        <Form.Item
          label="岗位名称"
          name="jobTitle"
          rules={[
            { required: true, message: '请输入岗位名称' },
            { max: 40, message: '岗位名称不超过 40 个字符' },
          ]}
        >
          <Input placeholder="例如：后端开发工程师" maxLength={40} />
        </Form.Item>

        <Form.Item
          label="投递渠道"
          name="channel"
          rules={[
            { required: true, message: '请选择或输入投递渠道' },
            { max: 50, message: '渠道名称不超过 50 个字符' },
          ]}
        >
          <AutoComplete
            placeholder="选择或输入渠道"
            options={channelOptions.map((channel) => ({ value: channel }))}
            filterOption={(input, option) =>
              String(option?.value ?? '')
                .toLowerCase()
                .includes(input.toLowerCase())
            }
          />
        </Form.Item>

        <div className="channel-manage">
          <div className="channel-manage__head">自定义渠道</div>
          {customChannels.length > 0 ? (
            customChannels.map((name) => (
              <div className="channel-manage__item" key={name}>
                <span>{name}</span>
                <Button
                  type="text"
                  size="small"
                  danger
                  icon={<DeleteOutlined />}
                  aria-label={`删除渠道 ${name}`}
                  onClick={() => handleRemoveChannel(name)}
                />
              </div>
            ))
          ) : (
            <div className="channel-manage__empty">暂无自定义渠道</div>
          )}
          <div className="channel-manage__add">
            <Input
              size="small"
              value={newChannel}
              placeholder="输入新渠道名称"
              onChange={(event) => setNewChannel(event.target.value)}
              onPressEnter={handleAddChannel}
            />
            <Button size="small" type="primary" onClick={handleAddChannel} style={{ flexShrink: 0 }}>
              添加
            </Button>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 12 }}>
          <Form.Item label="工作地点" name="location" style={{ flex: 1 }}>
            <Input placeholder="西安 / 深圳" maxLength={30} />
          </Form.Item>
          <Form.Item label="薪资范围" name="salaryRange" style={{ flex: 1 }}>
            <Input placeholder="15-25K" maxLength={20} />
          </Form.Item>
        </div>

        <Form.Item label="标签" name="tags">
          <Select
            mode="tags"
            placeholder="选择或输入自定义标签，回车确认"
            options={TAG_OPTIONS.map((tag) => ({ label: tag, value: tag }))}
            tokenSeparators={[',']}
          />
        </Form.Item>

        <Form.Item label="岗位描述" name="jdText">
          <Input.TextArea rows={5} maxLength={5000} />
        </Form.Item>

        <Form.Item label="备注" name="note">
          <Input.TextArea rows={2} placeholder="内推人、截止时间等" maxLength={500} showCount />
        </Form.Item>
      </Form>
    </Drawer>
  )
}
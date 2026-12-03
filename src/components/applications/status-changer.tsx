'use client'

import { useState } from 'react'
import { App, Button, Input, Modal, Select, Space, Tag } from 'antd'
import { SwapOutlined } from '@ant-design/icons'
import { TRANSITIONS, isAppStatus } from '@/lib/status'
import type { AppStatus } from '@/lib/status'
import { STATUS_COLORS } from '@/lib/constants'
import { StatusCelebration } from '@/components/applications/status-celebration'
import { useStatusCelebration } from '@/hooks/use-status-celebration'

interface StatusChangerProps {
  current: string
  onChanged: (to: string, note: string) => Promise<void>
}

export function StatusChanger({ current, onChanged }: StatusChangerProps) {
  const { message } = App.useApp()
  const { celebrating, celebrate, close, confirmGiveUp } = useStatusCelebration()
  const [open, setOpen] = useState(false)
  const [target, setTarget] = useState<string | undefined>(undefined)
  const [note, setNote] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (!isAppStatus(current)) return null
  const targets = TRANSITIONS[current]

  if (targets.length === 0) {
    return <Tag color="default">终态，不可再变更</Tag>
  }

  async function commitChange(status: AppStatus): Promise<void> {
    setSubmitting(true)
    try {
      await onChanged(status, note.trim())
      setOpen(false)
      setTarget(undefined)
      setNote('')
      celebrate(status)
    } catch (error) {
      message.error(error instanceof Error ? error.message : '状态更新失败')
    } finally {
      setSubmitting(false)
    }
  }

  function handleConfirm(): void {
    if (!target) {
      message.warning('请选择目标状态')
      return
    }
    if (!isAppStatus(target)) return
    if (target === '已放弃') {
      confirmGiveUp(() => commitChange(target))
      return
    }
    void commitChange(target)
  }

  return (
    <>
      <Button icon={<SwapOutlined />} onClick={() => setOpen(true)}>
        变更状态
      </Button>
      <Modal
        title="变更投递状态"
        open={open}
        onCancel={() => setOpen(false)}
        onOk={() => handleConfirm()}
        okText="确认变更"
        cancelText="取消"
        confirmLoading={submitting}
        destroyOnClose
        styles={{ body: { paddingBottom: 8 } }}
      >
        <Space direction="vertical" size={12} style={{ width: '100%' }}>
          <div style={{ fontSize: 13, color: '#8c8c8c', lineHeight: 1.7 }}>
            当前状态：
            <strong style={{ color: STATUS_COLORS[current] }}>{current}</strong>
            ，请选择要变更到的状态。
          </div>
          {current === '已接受' ? (
            <div style={{ fontSize: 12, color: '#8c8c8c', lineHeight: 1.7 }}>
              退回「Offer」后可重新接受其他录用意向。
            </div>
          ) : null}
          <Select
            style={{ width: '100%' }}
            placeholder="选择下一阶段"
            value={target}
            onChange={setTarget}
            options={targets.map((item) => ({ label: item, value: item }))}
          />
          <Input.TextArea
            rows={3}
            placeholder="备注（可选），例如：收到 HR 电话通知"
            maxLength={200}
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        </Space>
      </Modal>

      <StatusCelebration status={celebrating} onClose={close} />
    </>
  )
}
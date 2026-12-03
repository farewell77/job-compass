'use client'

import { useState } from 'react'
import { App } from 'antd'
import type { AppStatus } from '@/lib/status'

export function useStatusCelebration() {
  const { modal } = App.useApp()
  const [celebrating, setCelebrating] = useState<AppStatus | null>(null)

  function celebrate(status: AppStatus): void {
    setCelebrating(status)
  }

  function close(): void {
    setCelebrating(null)
  }

  function confirmGiveUp(onConfirm: () => void | Promise<void>): void {
    modal.confirm({
      title: '确定放弃吗？',
      content: '放弃后可以回到「待投递」重新开始，这条投递会标记为已结束。',
      okText: '确认放弃',
      cancelText: '再想想',
      okButtonProps: { danger: true },
      centered: true,
      onOk: onConfirm,
    })
  }

  return { celebrating, celebrate, close, confirmGiveUp }
}
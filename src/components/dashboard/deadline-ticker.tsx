'use client'

import { useMemo } from 'react'
import { ClockCircleOutlined, RightOutlined } from '@ant-design/icons'
import { countdownText, dayjs } from '@/lib/format'
import type { InterviewWithApplication } from '@/types'

interface DeadlineTickerProps {
  interviews: InterviewWithApplication[]
  onOpen: () => void
}

export function DeadlineTicker({ interviews, onOpen }: DeadlineTickerProps) {
  const text = useMemo(
    () =>
      interviews
        .map(
          (item) =>
            `${dayjs(item.scheduledAt).format('HH:mm')} ${item.companyName} · ${item.jobTitle}（${item.interviewType} · ${item.format}）${countdownText(item.scheduledAt)}`,
        )
        .join('　·　'),
    [interviews],
  )

  if (interviews.length === 0) return null

  return (
    <div
      className="deadline-ticker"
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onOpen()
        }
      }}
      aria-label={`今日 ${interviews.length} 场面试，点击查看面试日历`}
    >
      <span className="deadline-ticker__badge">
        <ClockCircleOutlined />
        今日面试 {interviews.length} 场
      </span>
      <div className="deadline-ticker__viewport">
        <div className="deadline-ticker__track">
          <span>{text}</span>
          <span aria-hidden>{text}</span>
        </div>
      </div>
      <span className="deadline-ticker__more" aria-hidden>
        <RightOutlined />
      </span>
    </div>
  )
}
'use client'

import { useDraggable } from '@dnd-kit/core'
import { CSS } from '@dnd-kit/utilities'
import { Space, Tag } from 'antd'
import { CalendarOutlined, EnvironmentOutlined } from '@ant-design/icons'
import { StatusTag } from '@/components/common/status-tag'
import { formatShortDate, parseTags } from '@/lib/format'
import { parseHistory } from '@/lib/status'
import type { ApplicationListItem } from '@/types'

interface AppCardProps {
  application: ApplicationListItem
  onClick: () => void
  overlay?: boolean
  disabled?: boolean
}

export function AppCard({ application, onClick, overlay = false, disabled = false }: AppCardProps) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: application.id,
    data: { status: application.status },
    disabled: overlay || disabled,
  })

  const style = overlay
    ? { boxShadow: '0 12px 28px rgba(0,0,0,0.16)' }
    : {
        transform: CSS.Translate.toString(transform),
        opacity: isDragging ? 0.4 : 1,
      }

  const tags = parseTags(application.tags)
  const reachedOffer = parseHistory(application.statusHistory).some(
    (item) => item.status === 'Offer',
  )

  return (
    <div
      ref={overlay ? undefined : setNodeRef}
      style={style}
      className={`kanban-card${overlay ? ' kanban-card--dragging' : ''}`}
      onClick={onClick}
      {...(overlay ? {} : listeners)}
      {...(overlay ? {} : attributes)}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ minWidth: 0 }}>
          <div className="kanban-card__company">{application.companyName}</div>
          <div className="kanban-card__job">{application.jobTitle}</div>
        </div>
        <Space size={4} style={{ flexShrink: 0 }}>
          {reachedOffer && application.status !== 'Offer' ? (
            <Tag color="green" style={{ marginInlineEnd: 0 }}>
              Offer
            </Tag>
          ) : null}
          <StatusTag status={application.status} />
        </Space>
      </div>

      <div className="kanban-card__meta">
        <Tag style={{ marginInlineEnd: 0 }}>{application.channel}</Tag>
        {application.location ? (
          <span>
            <EnvironmentOutlined /> {application.location}
          </span>
        ) : null}
        {application.nextInterviewAt ? (
          <span>
            <CalendarOutlined /> {formatShortDate(application.nextInterviewAt)}
          </span>
        ) : null}
      </div>

      {tags.length > 0 ? (
        <div style={{ marginTop: 8 }}>
          {tags.map((tag) => (
            <Tag key={tag} color="blue" style={{ fontSize: 11 }}>
              {tag}
            </Tag>
          ))}
        </div>
      ) : null}
    </div>
  )
}
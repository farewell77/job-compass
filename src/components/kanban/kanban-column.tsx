'use client'

import { useDroppable } from '@dnd-kit/core'
import { Badge } from 'antd'
import { AppCard } from '@/components/kanban/app-card'
import { STATUS_COLORS } from '@/lib/constants'
import { isAppStatus, isTerminal } from '@/lib/status'
import type { AppStatus } from '@/lib/status'
import type { ApplicationListItem } from '@/types'

interface KanbanColumnProps {
  status: AppStatus
  title?: string
  applications: ApplicationListItem[]
  onCardClick: (id: string) => void
  locked: boolean
}

export function KanbanColumn({
  status,
  title,
  applications,
  onCardClick,
  locked,
}: KanbanColumnProps) {
  const { setNodeRef, isOver } = useDroppable({ id: `column_${status}` })
  const label = title ?? status

  return (
    <section
      ref={setNodeRef}
      className="kanban-column"
      style={isOver && !locked ? { borderColor: '#1677ff', background: '#f0f7ff' } : undefined}
      aria-label={`${label}列，共 ${applications.length} 个岗位`}
    >
      <header className="kanban-column__header">
        <div className="kanban-column__title">
          <span className="kanban-column__dot" style={{ background: STATUS_COLORS[status] }} />
          {label}
        </div>
        <Badge count={applications.length} showZero color="#d9d9d9" />
      </header>

      <div className="kanban-column__body">
        {applications.map((application) => {
          const cardLocked =
            locked || (isAppStatus(application.status) && isTerminal(application.status))
          return (
            <AppCard
              key={application.id}
              application={application}
              onClick={() => onCardClick(application.id)}
              disabled={cardLocked}
            />
          )
        })}
        {applications.length === 0 ? <div className="kanban-empty">拖动卡片到这里</div> : null}
      </div>
    </section>
  )
}
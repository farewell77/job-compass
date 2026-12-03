import type { ReactNode } from 'react'
import { Empty } from 'antd'

interface EmptyStateProps {
  title: string
  description?: string
  action?: ReactNode
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <Empty
      image={Empty.PRESENTED_IMAGE_SIMPLE}
      description={
        <div>
          <div style={{ color: '#595959', fontWeight: 500 }}>{title}</div>
          {description ? (
            <div style={{ color: '#8c8c8c', fontSize: 12, marginTop: 4 }}>{description}</div>
          ) : null}
        </div>
      }
    >
      {action}
    </Empty>
  )
}
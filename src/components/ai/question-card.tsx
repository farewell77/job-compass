import { Card, Tag } from 'antd'
import type { ReactNode } from 'react'

interface QuestionCardProps {
  index: number
  title: string
  tags: ReactNode
  answerGuide: string
  example?: string
}

export function QuestionCard({ index, title, tags, answerGuide, example }: QuestionCardProps) {
  return (
    <Card size="small" style={{ marginBottom: 12, overflow: 'hidden' }}>
      <div style={{ display: 'flex', gap: 10 }}>
        <div
          style={{
            flexShrink: 0,
            width: 24,
            height: 24,
            borderRadius: '50%',
            background: '#e6f4ff',
            color: '#1677ff',
            fontSize: 12,
            fontWeight: 600,
            display: 'grid',
            placeItems: 'center',
          }}
        >
          {index}
        </div>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontWeight: 500, lineHeight: 1.6, overflowWrap: 'anywhere' }}>{title}</div>
          <div style={{ marginTop: 6, maxWidth: '100%', overflowWrap: 'anywhere' }}>{tags}</div>
          <div
            style={{
              marginTop: 10,
              padding: 10,
              background: '#fafafa',
              borderRadius: 6,
              fontSize: 13,
              color: '#595959',
              lineHeight: 1.8,
            }}
          >
            <Tag color="blue" style={{ marginBottom: 6 }}>
              答题要点
            </Tag>
            <div style={{ overflowWrap: 'anywhere' }}>{answerGuide}</div>
          </div>
          {example ? (
            <div
              style={{
                marginTop: 8,
                padding: 10,
                background: '#f6ffed',
                borderRadius: 6,
                fontSize: 13,
                color: '#3f6600',
                lineHeight: 1.8,
              }}
            >
              <Tag color="green" style={{ marginBottom: 6 }}>
                答题示例
              </Tag>
              <div style={{ overflowWrap: 'anywhere' }}>{example}</div>
            </div>
          ) : null}
        </div>
      </div>
    </Card>
  )
}
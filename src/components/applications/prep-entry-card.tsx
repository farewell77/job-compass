import { Button, Card, Tag } from 'antd'
import { RobotOutlined } from '@ant-design/icons'
import type { PrepQuestion } from '@/types'

interface PrepEntryCardProps {
  prepQuestion: PrepQuestion | null
  onOpen: () => void
}

function countQuestions(raw: string): number {
  try {
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null) return 0
    const record = parsed as Record<string, unknown>
    const tech = Array.isArray(record.techQuestions) ? record.techQuestions.length : 0
    const project = Array.isArray(record.projectQuestions) ? record.projectQuestions.length : 0
    const behavior = Array.isArray(record.behaviorQuestions) ? record.behaviorQuestions.length : 0
    return tech + project + behavior
  } catch {
    return 0
  }
}

export function PrepEntryCard({ prepQuestion, onOpen }: PrepEntryCardProps) {
  const total = prepQuestion ? countQuestions(prepQuestion.questions) : 0

  return (
    <Card
      title="AI 面试备战"
      extra={<Tag color="blue">基于职位描述 + 简历</Tag>}
      style={{ marginBottom: 16 }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
        <div style={{ color: '#595959', fontSize: 13 }}>
          {prepQuestion
            ? `已生成 ${total} 道题，包含技术题、项目题与行为题，附答题要点。`
            : '还没有生成面试题。补充职位描述与简历后，可生成 10 道针对性问题。'}
        </div>
        <Button type="primary" icon={<RobotOutlined />} onClick={onOpen}>
          {prepQuestion ? '查看题库' : '生成面试题'}
        </Button>
      </div>
    </Card>
  )
}
import { Button, Card, Empty, List, Tag } from 'antd'
import { CalendarOutlined, LinkOutlined } from '@ant-design/icons'
import { INTERVIEW_TYPE_COLORS } from '@/lib/constants'
import { formatDateTime } from '@/lib/format'
import type { Interview } from '@/types'

interface InterviewListCardProps {
  interviews: Interview[]
  onManage: () => void
}

function resultColor(result: string | null): string {
  if (result === '通过') return 'green'
  if (result === '未通过') return 'red'
  return 'gold'
}

export function InterviewListCard({ interviews, onManage }: InterviewListCardProps) {
  return (
    <Card
      title={`面试记录（${interviews.length}）`}
      style={{ marginBottom: 16 }}
      extra={
        <Button type="link" size="small" onClick={onManage}>
          管理面试
        </Button>
      }
    >
      {interviews.length === 0 ? (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="还没有面试安排" />
      ) : (
        <List
          dataSource={interviews}
          renderItem={(interview) => (
            <List.Item
              actions={[
                <Tag key="status" color={interview.result ? resultColor(interview.result) : 'default'}>
                  {interview.result ?? interview.status}
                </Tag>,
              ]}
            >
              <List.Item.Meta
                avatar={<CalendarOutlined style={{ fontSize: 18, color: INTERVIEW_TYPE_COLORS[interview.interviewType] ?? '#1677ff' }} />}
                title={
                  <span>
                    {interview.round ? `第 ${interview.round} 轮 · ` : ''}
                    {interview.interviewType}
                    <Tag
                      style={{ marginLeft: 8 }}
                      color={INTERVIEW_TYPE_COLORS[interview.interviewType] ?? 'blue'}
                    >
                      {interview.format}
                    </Tag>
                  </span>
                }
                description={
                  <div>
                    <div>
                      {formatDateTime(interview.scheduledAt)}
                      {interview.duration ? ` · ${interview.duration} 分钟` : ''}
                      {interview.location ? (
                        <span style={{ marginLeft: 8 }}>
                          <LinkOutlined /> {interview.location}
                        </span>
                      ) : null}
                    </div>
                    {interview.feedback ? (
                      <div style={{ marginTop: 4, fontSize: 12, color: '#595959' }}>
                        复盘笔记：{interview.feedback}
                      </div>
                    ) : null}
                  </div>
                }
              />
            </List.Item>
          )}
        />
      )}
    </Card>
  )
}
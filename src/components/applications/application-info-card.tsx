import { Card, Descriptions, Tag } from 'antd'
import { StatusTag } from '@/components/common/status-tag'
import { formatDateTime, parseTags } from '@/lib/format'
import type { Application } from '@/types'

export function ApplicationInfoCard({ application }: { application: Application }) {
  const tags = parseTags(application.tags)

  return (
    <Card title="岗位信息" style={{ marginBottom: 16 }}>
      <Descriptions column={{ xs: 1, sm: 2, lg: 3 }} size="small" colon={false}>
        <Descriptions.Item label="公司">{application.companyName}</Descriptions.Item>
        <Descriptions.Item label="岗位">{application.jobTitle}</Descriptions.Item>
        <Descriptions.Item label="渠道">{application.channel}</Descriptions.Item>
        <Descriptions.Item label="当前状态">
          <StatusTag status={application.status} />
        </Descriptions.Item>
        <Descriptions.Item label="地点">{application.location ?? '—'}</Descriptions.Item>
        <Descriptions.Item label="薪资">{application.salaryRange ?? '—'}</Descriptions.Item>
        <Descriptions.Item label="投递时间">{formatDateTime(application.appliedAt)}</Descriptions.Item>
        <Descriptions.Item label="创建时间">{formatDateTime(application.createdAt)}</Descriptions.Item>
        <Descriptions.Item label="更新时间">{formatDateTime(application.updatedAt)}</Descriptions.Item>
        <Descriptions.Item label="标签" span={3}>
          {tags.length > 0 ? tags.map((tag) => (
            <Tag key={tag} color="blue">
              {tag}
            </Tag>
          )) : '—'}
        </Descriptions.Item>
        <Descriptions.Item label="备注" span={3}>
          {application.note ?? '—'}
        </Descriptions.Item>
      </Descriptions>

      {application.jdText ? (
        <div style={{ marginTop: 16 }}>
          <div style={{ fontWeight: 600, marginBottom: 8 }}>岗位描述</div>
          <div className="markdown-text" style={{ color: '#595959', fontSize: 13 }}>
            {application.jdText}
          </div>
        </div>
      ) : null}
    </Card>
  )
}
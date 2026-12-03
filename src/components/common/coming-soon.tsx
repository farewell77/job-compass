import type { ReactNode } from 'react'
import { Card, Tag } from 'antd'
import { PageHeader } from '@/components/common/page-header'

interface ComingSoonProps {
  title: string
  description: string
  stage: string
  features: string[]
  extra?: ReactNode
}

export function ComingSoon({ title, description, stage, features, extra }: ComingSoonProps) {
  return (
    <div>
      <PageHeader title={title} description={description} extra={extra} />
      <Card>
        <Tag color="processing" style={{ marginBottom: 16 }}>
          {stage} 交付
        </Tag>
        <div style={{ color: '#8c8c8c', fontSize: 13, marginBottom: 16 }}>
          该页面骨架与路由已就绪，接口契约已在 Mock 层实现，后续迭代直接替换业务组件即可。
        </div>
        <ul style={{ margin: 0, paddingLeft: 20, color: '#595959', lineHeight: 2 }}>
          {features.map((feature) => (
            <li key={feature}>{feature}</li>
          ))}
        </ul>
      </Card>
    </div>
  )
}
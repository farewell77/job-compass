import type { Metadata } from 'next'
import { AntdRegistry } from '@ant-design/nextjs-registry'
import '@/app/globals.css'
import '@/app/glass-theme.css'
import { AntdConfigProvider } from '@/components/common/antd-config-provider'

export const metadata: Metadata = {
  title: '求职罗盘 | 求职投递与面试管理',
  description: '统一管理多渠道投递，AI 自动识别招聘邮件并生成针对性面试题。',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>
        <AntdRegistry>
          <AntdConfigProvider>{children}</AntdConfigProvider>
        </AntdRegistry>
      </body>
    </html>
  )
}
'use client'

import { App as AntdApp, ConfigProvider } from 'antd'
import zhCN from 'antd/locale/zh_CN'
import dayjs from 'dayjs'
import 'dayjs/locale/zh-cn'

dayjs.locale('zh-cn')

const UI_FONT =
  '"Inter", "SF Pro Display", -apple-system, BlinkMacSystemFont, "Segoe UI", "HarmonyOS Sans SC", "MiSans", "PingFang SC", "Microsoft YaHei", sans-serif'

export function AntdConfigProvider({ children }: { children: React.ReactNode }) {
  return (
    <ConfigProvider
      locale={zhCN}
      theme={{
        token: {
          colorPrimary: '#2563eb',
          borderRadius: 12,
          fontSize: 14,
          fontFamily: UI_FONT,
          colorText: '#0f1e3d',
          colorTextSecondary: '#5b6b88',
          colorBorder: 'rgba(203, 213, 235, 0.9)',
          colorBgLayout: 'transparent',
          boxShadow: '0 12px 32px rgba(15, 42, 90, 0.06)',
        },
        components: {
          Card: { paddingLG: 22, borderRadiusLG: 16 },
          Table: { headerBg: 'rgba(246, 248, 252, 0.9)', headerColor: '#5b6b88' },
          Button: { controlHeight: 38, borderRadius: 10 },
          Menu: { itemHeight: 42, itemBorderRadius: 10 },
          Modal: { borderRadiusLG: 18 },
        },
      }}
    >
      <AntdApp>{children}</AntdApp>
    </ConfigProvider>
  )
}
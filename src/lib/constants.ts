import type { AppStatus } from '@/lib/status'

export const STATUS_COLORS: Record<AppStatus, string> = {
  待投递: '#8c8c8c',
  已投递: '#1677ff',
  笔试: '#722ed1',
  面试中: '#fa8c16',
  Offer: '#52c41a',
  已接受: '#13c2c2',
  已拒绝: '#ff4d4f',
  已放弃: '#bfbfbf',
}

export const STATUS_BG: Record<AppStatus, string> = {
  待投递: '#f5f5f5',
  已投递: '#e6f4ff',
  笔试: '#f3e8ff',
  面试中: '#fff2e8',
  Offer: '#f6ffed',
  已接受: '#e6fffb',
  已拒绝: '#fff1f0',
  已放弃: '#fafafa',
}

export const CHANNELS = ['BOSS直聘', '官网', '内推', '牛客', '其他'] as const

export const INTERVIEW_TYPES = ['技术面', 'HR面', '笔试', '群面'] as const

export const INTERVIEW_FORMATS = ['线上', '线下'] as const

export const INTERVIEW_STATUS = ['待确认', '已确认', '已完成', '已取消'] as const

export const INTERVIEW_RESULTS = ['通过', '待定', '未通过'] as const

export const TAG_OPTIONS = ['心仪', '大厂', '保底', '急招', '已内推'] as const

export const PAGE_SIZE_OPTIONS = [10, 20, 50] as const

export const APP_NAME = '求职罗盘'

export const APP_SLOGAN = '校招路上最靠谱的导航'

export const INTERVIEW_TYPE_COLORS: Record<string, string> = {
  技术面: '#1677ff',
  HR面: '#eb2f96',
  笔试: '#13c2c2',
  群面: '#722ed1',
}

export const ROUTE_ITEMS = [
  { key: 'dashboard', href: '/', label: '首页总览' },
  { key: 'applications', href: '/applications', label: '岗位列表' },
  { key: 'kanban', href: '/kanban', label: '投递看板' },
  { key: 'calendar', href: '/calendar', label: '面试日历' },
  { key: 'interviews', href: '/interviews', label: '面试列表' },
  { key: 'ai-email', href: '/ai-email', label: '智能识别' },
  { key: 'analytics', href: '/analytics', label: '数据分析' },
  { key: 'profile', href: '/profile', label: '个人中心' },
] as const
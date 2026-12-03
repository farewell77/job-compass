'use client'

import { useEffect, useMemo, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import {
  AppstoreOutlined,
  BarChartOutlined,
  CalendarOutlined,
  DownOutlined,
  HomeOutlined,
  LogoutOutlined,
  MailOutlined,
  MenuFoldOutlined,
  MenuOutlined,
  MenuUnfoldOutlined,
  ProjectOutlined,
  ScheduleOutlined,
  SettingOutlined,
  SmileOutlined,
  UserOutlined,
} from '@ant-design/icons'
import { App, Button, Dropdown, Menu, Spin, Tooltip } from 'antd'
import type { MenuProps } from 'antd'
import { CompassMark } from '@/components/brand/compass-mark'
import { api } from '@/lib/api-client'
import { JOB_STATUS_OPTIONS } from '@/lib/job-status'
import { useJobStatus } from '@/hooks/use-job-status'
import type { User } from '@/types'

interface MainShellProps {
  children: React.ReactNode
}

const menuItems: MenuProps['items'] = [
  { key: '/', icon: <HomeOutlined />, label: '首页总览' },
  {
    type: 'group',
    label: '投递管理',
    children: [
      { key: '/applications', icon: <AppstoreOutlined />, label: '岗位列表' },
      { key: '/kanban', icon: <ProjectOutlined />, label: '投递看板' },
    ],
  },
  {
    type: 'group',
    label: '面试管理',
    children: [
      { key: '/calendar', icon: <CalendarOutlined />, label: '面试日历' },
      { key: '/interviews', icon: <ScheduleOutlined />, label: '面试列表' },
    ],
  },
  {
    type: 'group',
    label: 'AI 助手',
    children: [{ key: '/ai-email', icon: <MailOutlined />, label: '智能识别' }],
  },
  { key: '/analytics', icon: <BarChartOutlined />, label: '数据分析' },
  { key: '/profile', icon: <UserOutlined />, label: '个人中心' },
]

const PREFETCH_ROUTES = [
  '/applications',
  '/kanban',
  '/calendar',
  '/interviews',
  '/ai-email',
  '/analytics',
  '/profile',
]

const COLLAPSE_STORAGE_KEY = 'jc_sidebar_collapsed'
const SIDER_WIDTH = 236
const SIDER_COLLAPSED_WIDTH = 80
const SIDER_MOBILE_WIDTH = 232

const TITLE_MAP: Record<string, string> = {
  '/': '首页总览',
  '/applications': '岗位列表',
  '/kanban': '投递看板',
  '/calendar': '面试日历',
  '/interviews': '面试列表',
  '/ai-email': '智能识别',
  '/analytics': '数据分析',
  '/profile': '个人中心',
}

function resolveSelectedKey(pathname: string): string {
  if (pathname === '/') return '/'
  if (pathname.startsWith('/applications')) return '/applications'
  const matched = Object.keys(TITLE_MAP).find((key) => key !== '/' && pathname.startsWith(key))
  return matched ?? pathname
}

export function MainShell({ children }: MainShellProps) {
  const router = useRouter()
  const pathname = usePathname()
  const { message } = App.useApp()
  const [user, setUser] = useState<User | null>(null)
  const [checking, setChecking] = useState(true)
  const [menuOpen, setMenuOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const [isMobile, setIsMobile] = useState(false)
  const [navigating, setNavigating] = useState(false)
  const { status: jobStatus, setStatus: setJobStatus } = useJobStatus(user?.id)

  useEffect(() => {
    let cancelled = false
    api
      .get<{ user: User }>('/api/auth/me')
      .then((result) => {
        if (!cancelled) {
          setUser(result.user)
          setChecking(false)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setChecking(false)
          router.replace('/login')
        }
      })
    return () => {
      cancelled = true
    }
  }, [router])

  useEffect(() => {
    setMenuOpen(false)
    setNavigating(false)
  }, [pathname])

  useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem(COLLAPSE_STORAGE_KEY) === '1')
    } catch {
      setCollapsed(false)
    }

    const query = window.matchMedia('(max-width: 900px)')
    const apply = (): void => setIsMobile(query.matches)
    apply()
    query.addEventListener('change', apply)
    return () => query.removeEventListener('change', apply)
  }, [])

  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || isMobile) return
    const timers = PREFETCH_ROUTES.map((href, index) =>
      window.setTimeout(() => router.prefetch(href), 1500 + index * 320),
    )
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer))
    }
  }, [router, isMobile])

  const title = useMemo(() => {
    if (pathname.startsWith('/ai-prep')) return 'AI 备战'
    if (pathname.startsWith('/applications/')) return '岗位详情'
    return TITLE_MAP[resolveSelectedKey(pathname)] ?? '求职罗盘'
  }, [pathname])

  function toggleCollapsed(): void {
    setCollapsed((previous) => {
      const next = !previous
      try {
        window.localStorage.setItem(COLLAPSE_STORAGE_KEY, next ? '1' : '0')
      } catch {
        // 忽略隐私模式下的存储异常
      }
      return next
    })
  }

  async function handleLogout(): Promise<void> {
    try {
      await api.post('/api/auth/logout')
    } catch {
      message.warning('退出登录失败，已清理本地状态')
    }
    router.replace('/login')
  }

  if (checking) {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>
        <Spin size="large" tip="正在校验登录状态">
          <div style={{ padding: 24 }} />
        </Spin>
      </div>
    )
  }

  const userMenu: MenuProps['items'] = [
    {
      key: 'job-status',
      icon: <SmileOutlined />,
      label: '求职状态',
      children: JOB_STATUS_OPTIONS.map((option) => ({
        key: `job:${option.id}`,
        label: option.label,
      })),
    },
    { type: 'divider' },
    { key: 'profile', icon: <SettingOutlined />, label: '个人中心' },
    { key: 'logout', icon: <LogoutOutlined />, label: '退出登录', danger: true },
  ]

  const siderWidth = isMobile
    ? SIDER_MOBILE_WIDTH
    : collapsed
      ? SIDER_COLLAPSED_WIDTH
      : SIDER_WIDTH
  const showBrandName = isMobile || !collapsed

  return (
    <div className="main-shell">
      {navigating ? <div className="route-progress" aria-hidden /> : null}

      <aside
        className={`main-sider${menuOpen ? ' main-sider--open' : ''}${collapsed && !isMobile ? ' main-sider--collapsed' : ''}`}
        style={{ width: siderWidth }}
      >
        <div className="main-brand">
          <CompassMark size={40} variant="gold" animated />
          {showBrandName ? (
            <span className="main-brand__brandtext">
              <span className="main-brand__name">求职罗盘</span>
              <span className="main-brand__tagline">JOB COMPASS</span>
            </span>
          ) : null}
        </div>
        <Menu
          mode="inline"
          theme="dark"
          inlineCollapsed={!isMobile && collapsed}
          selectedKeys={[resolveSelectedKey(pathname)]}
          items={menuItems}
          style={{ borderInlineEnd: 'none', paddingBottom: 24 }}
          onClick={({ key }) => {
            if (key === pathname) return
            setNavigating(true)
            router.push(key)
          }}
        />
      </aside>

      {menuOpen ? (
        <div className="mobile-mask" onClick={() => setMenuOpen(false)} aria-hidden />
      ) : null}

      <div className="main-content">
        <header className="main-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Tooltip title={collapsed ? '展开侧边栏' : '收起侧边栏'}>
              <Button
                className="desktop-menu-button"
                type="text"
                icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
                aria-label={collapsed ? '展开侧边栏' : '收起侧边栏'}
                onClick={toggleCollapsed}
              />
            </Tooltip>
            <Button
              className="mobile-menu-button"
              type="text"
              icon={<MenuOutlined />}
              aria-label="打开菜单"
              onClick={() => setMenuOpen(true)}
            />
            <span style={{ fontSize: 15, fontWeight: 500 }}>{title}</span>

          </div>

          <Dropdown
            menu={{
              items: userMenu,
              selectable: true,
              selectedKeys: [`job:${jobStatus.id}`],
              onClick: ({ key }) => {
                if (key.startsWith('job:')) {
                  setJobStatus(key.slice(4))
                  return
                }
                if (key === 'logout') void handleLogout()
                if (key === 'profile') router.push('/profile')
              },
            }}
          >
            <div className="user-chip">
              <span className="user-chip__avatar">
                {user?.name?.slice(0, 1) ?? '求'}
                <i className="user-chip__status" aria-hidden />
              </span>
              <span className="user-chip__meta">
                <span className="user-chip__name">{user?.name ?? '未登录'}</span>
                <span className="user-chip__role">{jobStatus.label}</span>
              </span>
              <DownOutlined className="user-chip__caret" />
            </div>
          </Dropdown>
        </header>

        <main className="main-body">{children}</main>
      </div>
    </div>
  )
}
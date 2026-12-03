'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  closestCorners,
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import type { DragEndEvent, DragStartEvent } from '@dnd-kit/core'
import { App, Button, Skeleton, Space, Tag } from 'antd'
import { LeftOutlined, PlusOutlined, ReloadOutlined, RightOutlined } from '@ant-design/icons'
import { api } from '@/lib/api-client'
import { canTransition, isAppStatus, isTerminal } from '@/lib/status'
import type { AppStatus } from '@/lib/status'
import { PageHeader } from '@/components/common/page-header'
import { ErrorState } from '@/components/common/error-state'
import { EmptyState } from '@/components/common/empty-state'
import { KanbanColumn } from '@/components/kanban/kanban-column'
import { AppCard } from '@/components/kanban/app-card'
import { NewAppDrawer } from '@/components/applications/new-app-drawer'
import { StatusCelebration } from '@/components/applications/status-celebration'
import { useStatusCelebration } from '@/hooks/use-status-celebration'
import { useAsync } from '@/hooks/use-async'
import type { ApplicationListItem, ListApplicationsResult } from '@/types'

const PAGE_SIZE = 50

const KANBAN_STATUSES: AppStatus[] = ['待投递', '已投递', '笔试', '面试中', 'Offer', '已拒绝', '已放弃']

function columnApplications(status: AppStatus, items: ApplicationListItem[]): ApplicationListItem[] {
  if (status === 'Offer') {
    return items.filter((item) => item.status === 'Offer' || item.status === '已接受')
  }
  return items.filter((item) => item.status === status)
}

async function loadAllApplications(): Promise<ListApplicationsResult> {
  const first = await api.get<ListApplicationsResult>('/api/applications', {
    page: 1,
    pageSize: PAGE_SIZE,
  })
  const totalPages = Math.ceil(first.total / PAGE_SIZE)
  if (totalPages <= 1) return first

  const rest = await Promise.all(
    Array.from({ length: totalPages - 1 }, (_, index) =>
      api.get<ListApplicationsResult>('/api/applications', {
        page: index + 2,
        pageSize: PAGE_SIZE,
      }),
    ),
  )

  return {
    ...first,
    items: [first, ...rest].flatMap((page) => page.items),
  }
}

export function KanbanBoard() {
  const router = useRouter()
  const { message } = App.useApp()
  const { celebrating, celebrate, close, confirmGiveUp } = useStatusCelebration()
  const [items, setItems] = useState<ApplicationListItem[]>([])
  const [activeId, setActiveId] = useState<string | null>(null)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [trackWidth, setTrackWidth] = useState(0)
  const boardRef = useRef<HTMLDivElement>(null)
  const topScrollRef = useRef<HTMLDivElement>(null)
  const { data, loading, error, refetch } = useAsync<ListApplicationsResult>(
    () => loadAllApplications(),
    'kanban',
  )

  useEffect(() => {
    if (data) setItems(data.items)
  }, [data])

  useEffect(() => {
    const board = boardRef.current
    if (!board) return
    const update = (): void => setTrackWidth(board.scrollWidth)
    update()
    const observer = new ResizeObserver(update)
    observer.observe(board)
    return () => observer.disconnect()
  }, [items.length])

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))

  function handleDragStart(event: DragStartEvent): void {
    setActiveId(String(event.active.id))
  }

  function syncScroll(source: 'top' | 'board'): void {
    const board = boardRef.current
    const top = topScrollRef.current
    if (!board || !top) return
    if (source === 'top') {
      board.scrollLeft = top.scrollLeft
    } else {
      top.scrollLeft = board.scrollLeft
    }
  }

  function scrollBoard(direction: 1 | -1): void {
    const board = boardRef.current
    if (!board) return
    board.scrollBy({ left: direction * 260, behavior: 'smooth' })
  }

  async function applyMove(cardId: string, to: AppStatus): Promise<void> {
    const snapshot = items
    setItems((prev) =>
      prev.map((item) => (item.id === cardId ? { ...item, status: to } : item)),
    )

    try {
      await api.patch(`/api/applications/${cardId}/status`, { to })
      celebrate(to)
    } catch (reason) {
      setItems(snapshot)
      message.error(reason instanceof Error ? reason.message : '状态更新失败，已回滚')
    }
  }

  function handleDragEnd(event: DragEndEvent): void {
    setActiveId(null)
    const overId = event.over?.id
    if (!overId) return

    const activeCardId = String(event.active.id)
    const targetStatus = String(overId).replace('column_', '')
    const current = items.find((item) => item.id === activeCardId)
    if (!current) return
    if (current.status === targetStatus) return
    if (!isAppStatus(current.status) || !isAppStatus(targetStatus)) return

    if (!canTransition(current.status, targetStatus)) {
      message.error(`不允许从「${current.status}」变更为「${targetStatus}」`)
      return
    }

    if (targetStatus === '已放弃') {
      confirmGiveUp(() => applyMove(activeCardId, '已放弃'))
      return
    }

    void applyMove(activeCardId, targetStatus)
  }

  const activeApplication = items.find((item) => item.id === activeId) ?? null

  return (
    <div>
      <PageHeader
        title="投递看板"
        description="按阶段管理投递进度，拖动卡片完成状态流转，已结束岗位不可拖动"
        extra={
          <>
            <Button icon={<ReloadOutlined />} onClick={refetch} aria-label="刷新看板">
              刷新
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setDrawerOpen(true)}>
              新增岗位
            </Button>
          </>
        }
      />

      <Space style={{ marginBottom: 12 }} wrap>
        <Tag color="blue">共 {data?.total ?? items.length} 个岗位</Tag>
        <Tag>Offer 列含已接受</Tag>
        <Tag color="orange">顶部滑动条可左右切换</Tag>
      </Space>

      {error ? (
        <ErrorState message={error} onRetry={refetch} />
      ) : loading && items.length === 0 ? (
        <Skeleton active paragraph={{ rows: 10 }} />
      ) : items.length === 0 ? (
        <EmptyState
          title="看板还是空的"
          description="新增岗位后，卡片会出现在「待投递」列"
          action={
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setDrawerOpen(true)}>
              新增岗位
            </Button>
          }
        />
      ) : (
        <>
          <div className="kanban-toolbar">
            <Button
              size="small"
              icon={<LeftOutlined />}
              onClick={() => scrollBoard(-1)}
              aria-label="向左滚动看板"
            >
              左移
            </Button>
            <div
              className="kanban-scrollbar"
              ref={topScrollRef}
              onScroll={() => syncScroll('top')}
              aria-hidden
            >
              <div style={{ width: Math.max(trackWidth, 1), height: 1 }} />
            </div>
            <Button
              size="small"
              icon={<RightOutlined />}
              onClick={() => scrollBoard(1)}
              aria-label="向右滚动看板"
            >
              右移
            </Button>
          </div>

          <div className="kanban-wrapper" ref={boardRef} onScroll={() => syncScroll('board')}>
            <DndContext
              sensors={sensors}
              collisionDetection={closestCorners}
              onDragStart={handleDragStart}
              onDragEnd={(event) => void handleDragEnd(event)}
              onDragCancel={() => setActiveId(null)}
            >
              <div className="kanban-board">
                {KANBAN_STATUSES.map((status) => (
                  <KanbanColumn
                    key={status}
                    status={status}
                    title={status}
                    applications={columnApplications(status, items)}
                    onCardClick={(id) => router.push(`/applications/${id}`)}
                    locked={isTerminal(status)}
                  />
                ))}
              </div>
              <DragOverlay dropAnimation={null}>
                {activeApplication ? (
                  <AppCard application={activeApplication} onClick={() => undefined} overlay />
                ) : null}
              </DragOverlay>
            </DndContext>
          </div>
        </>
      )}

      <NewAppDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onSaved={() => refetch()}
      />

      <StatusCelebration status={celebrating} onClose={close} />
    </div>
  )
}
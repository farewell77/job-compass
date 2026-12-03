import dayjs from 'dayjs'
import { prisma } from '@/server/db'
import { APP_STATUS } from '@/lib/status'
import { toClientInterview } from '@/server/serialize'
import type { DashboardStats, DashboardTodo, InterviewWithApplication } from '@/types'

function toInterviewWithApplication(row: {
  interview: Parameters<typeof toClientInterview>[0]
  application: { companyName: string; jobTitle: string } | null
}): InterviewWithApplication {
  return {
    ...toClientInterview(row.interview),
    companyName: row.application?.companyName ?? '未知公司',
    jobTitle: row.application?.jobTitle ?? '未知岗位',
  }
}

function toTodo(row: {
  interview: Parameters<typeof toClientInterview>[0]
  application: { companyName: string; jobTitle: string } | null
}): DashboardTodo {
  return {
    interviewId: row.interview.id,
    applicationId: row.interview.applicationId,
    companyName: row.application?.companyName ?? '未知公司',
    jobTitle: row.application?.jobTitle ?? '未知岗位',
    interviewType: row.interview.interviewType,
    scheduledAt: row.interview.scheduledAt.toISOString(),
    status: row.interview.status,
  }
}

async function loadTodayWindow(userId: string) {
  const now = dayjs()
  const startOfToday = now.startOf('day').toDate()
  const endOfToday = now.endOf('day').toDate()
  const endOfWindow = now.add(3, 'day').endOf('day').toDate()

  const [todayRows, todoRows] = await Promise.all([
    prisma.interview.findMany({
      where: {
        userId,
        scheduledAt: { gte: startOfToday, lte: endOfToday },
        status: { not: '已取消' },
      },
      orderBy: { scheduledAt: 'asc' },
      include: { application: { select: { companyName: true, jobTitle: true } } },
    }),
    prisma.interview.findMany({
      where: {
        userId,
        OR: [
          { scheduledAt: { gte: startOfToday, lte: endOfWindow } },
          { status: '待确认', scheduledAt: { gt: new Date() } },
        ],
      },
      orderBy: { scheduledAt: 'asc' },
      include: { application: { select: { companyName: true, jobTitle: true } } },
    }),
  ])

  return {
    today: todayRows.map((row) => toInterviewWithApplication({ interview: row, application: row.application })),
    todos: todoRows.map((row) => toTodo({ interview: row, application: row.application })),
  }
}

export async function getDashboardStats(userId: string): Promise<DashboardStats> {
  const now = new Date()

  const [total, written, interviewing, offers, grouped, upcomingRows, todayWindow] = await Promise.all([
    prisma.application.count({ where: { userId } }),
    prisma.application.count({ where: { userId, status: '笔试' } }),
    prisma.application.count({ where: { userId, status: '面试中' } }),
    prisma.application.count({ where: { userId, status: { in: ['Offer', '已接受'] } } }),
    prisma.application.groupBy({
      by: ['status'],
      where: { userId },
      _count: { _all: true },
    }),
    prisma.interview.findMany({
      where: { userId, scheduledAt: { gte: now } },
      orderBy: { scheduledAt: 'asc' },
      take: 3,
      include: { application: { select: { companyName: true, jobTitle: true } } },
    }),
    loadTodayWindow(userId),
  ])

  const countByStatus = new Map(grouped.map((row) => [row.status, row._count._all]))
  const statusDistribution = APP_STATUS.map((status) => ({
    status,
    count: countByStatus.get(status) ?? 0,
  }))

  return {
    total,
    written,
    interviewing,
    offers,
    statusDistribution,
    upcomingInterviews: upcomingRows.map((row) =>
      toInterviewWithApplication({ interview: row, application: row.application }),
    ),
    todayInterviews: todayWindow.today,
    todos: todayWindow.todos,
  }
}

export async function getDashboardTodos(userId: string): Promise<DashboardTodo[]> {
  const window = await loadTodayWindow(userId)
  return window.todos
}
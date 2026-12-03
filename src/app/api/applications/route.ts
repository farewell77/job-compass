import type { NextRequest } from 'next/server'
import type { Prisma } from '@prisma/client'
import { prisma } from '@/server/db'
import { assertServerEnv } from '@/server/env'
import { requireUser } from '@/server/auth'
import { fail, handleRouteError, ok } from '@/server/response'
import { stringifyHistory } from '@/lib/status'
import {
  createApplicationSchema,
  listApplicationsQuerySchema,
  parseStatusFilter,
} from '@/server/validators/application'
import { toClientApplication } from '@/server/serialize'
import type { ApplicationListItem } from '@/types'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function toNullable(value: string | undefined): string | null {
  if (value === undefined) return null
  const trimmed = value.trim()
  return trimmed.length === 0 ? null : trimmed
}

export async function GET(req: NextRequest) {
  try {
    assertServerEnv()
    const auth = await requireUser()
    if (!auth.ok) return auth.response

    const parsed = listApplicationsQuerySchema.safeParse({
      q: req.nextUrl.searchParams.get('q') ?? undefined,
      status: req.nextUrl.searchParams.get('status') ?? undefined,
      channel: req.nextUrl.searchParams.get('channel') ?? undefined,
      page: req.nextUrl.searchParams.get('page') ?? undefined,
      pageSize: req.nextUrl.searchParams.get('pageSize') ?? undefined,
    })
    if (!parsed.success) {
      return fail('INVALID_BODY', parsed.error.issues[0]?.message ?? '查询参数格式错误')
    }

    const { q, status, channel, page, pageSize } = parsed.data
    const where: Prisma.ApplicationWhereInput = { userId: auth.userId }

    if (q.length > 0) {
      where.OR = [{ companyName: { contains: q } }, { jobTitle: { contains: q } }]
    }
    const statusFilters = parseStatusFilter(status)
    if (statusFilters.length === 1) {
      where.status = statusFilters[0]
    } else if (statusFilters.length > 1) {
      where.status = { in: statusFilters }
    }
    if (channel.length > 0) where.channel = channel

    const [total, rows] = await prisma.$transaction([
      prisma.application.count({ where }),
      prisma.application.findMany({
        where,
        orderBy: { updatedAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: { interviews: { select: { scheduledAt: true } } },
      }),
    ])

    const now = Date.now()
    const items: ApplicationListItem[] = rows.map((row) => {
      const times = row.interviews
        .map((item) => item.scheduledAt.getTime())
        .sort((a, b) => a - b)
      const next = times.find((time) => time >= now)
      return {
        ...toClientApplication(row),
        interviewCount: row.interviews.length,
        nextInterviewAt: next === undefined ? null : new Date(next).toISOString(),
      }
    })

    return ok({ items, total, page, pageSize })
  } catch (error) {
    return handleRouteError(error, 'GET /api/applications')
  }
}

export async function POST(req: NextRequest) {
  try {
    assertServerEnv()
    const auth = await requireUser()
    if (!auth.ok) return auth.response

    const parsed = createApplicationSchema.safeParse(await req.json().catch(() => null))
    if (!parsed.success) {
      return fail('INVALID_BODY', parsed.error.issues[0]?.message ?? '参数格式错误')
    }

    const { companyName, jobTitle, channel, jdText, salaryRange, location, tags, note } = parsed.data
    const now = new Date()
    const created = await prisma.application.create({
      data: {
        userId: auth.userId,
        companyName,
        jobTitle,
        channel,
        jdText: toNullable(jdText),
        salaryRange: toNullable(salaryRange),
        location: toNullable(location),
        tags: tags?.trim() ?? '',
        note: toNullable(note),
        status: '待投递',
        statusHistory: stringifyHistory([
          { status: '待投递', time: now.toISOString(), note: '创建岗位' },
        ]),
        appliedAt: null,
      },
    })

    return ok(toClientApplication(created), 201)
  } catch (error) {
    return handleRouteError(error, 'POST /api/applications')
  }
}
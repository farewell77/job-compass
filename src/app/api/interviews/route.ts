import type { NextRequest } from 'next/server'
import type { Prisma } from '@prisma/client'
import { prisma } from '@/server/db'
import { assertServerEnv } from '@/server/env'
import { requireUser } from '@/server/auth'
import { fail, handleRouteError, ok } from '@/server/response'
import { createInterviewSchema, listInterviewsQuerySchema } from '@/server/validators/interview'
import { toClientInterview } from '@/server/serialize'
import type { InterviewWithApplication } from '@/types'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function monthRange(month: string): { start: Date; end: Date } | null {
  const matched = /^(\d{4})-(\d{2})$/.exec(month)
  if (!matched) return null
  const year = Number(matched[1])
  const monthIndex = Number(matched[2]) - 1
  if (monthIndex < 0 || monthIndex > 11) return null
  return { start: new Date(year, monthIndex, 1), end: new Date(year, monthIndex + 1, 1) }
}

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

    const parsed = listInterviewsQuerySchema.safeParse({
      applicationId: req.nextUrl.searchParams.get('applicationId') ?? undefined,
      month: req.nextUrl.searchParams.get('month') ?? undefined,
    })
    if (!parsed.success) {
      return fail('INVALID_BODY', parsed.error.issues[0]?.message ?? '查询参数格式错误')
    }

    const where: Prisma.InterviewWhereInput = { userId: auth.userId }
    if (parsed.data.applicationId.length > 0) where.applicationId = parsed.data.applicationId
    if (parsed.data.month) {
      const range = monthRange(parsed.data.month)
      if (!range) return fail('INVALID_BODY', '月份格式应为 YYYY-MM')
      where.scheduledAt = { gte: range.start, lt: range.end }
    }

    const rows = await prisma.interview.findMany({
      where,
      orderBy: { scheduledAt: 'asc' },
      include: { application: { select: { companyName: true, jobTitle: true } } },
    })

    const items: InterviewWithApplication[] = rows.map((row) => ({
      ...toClientInterview(row),
      companyName: row.application.companyName,
      jobTitle: row.application.jobTitle,
    }))

    return ok(items)
  } catch (error) {
    return handleRouteError(error, 'GET /api/interviews')
  }
}

export async function POST(req: NextRequest) {
  try {
    assertServerEnv()
    const auth = await requireUser()
    if (!auth.ok) return auth.response

    const parsed = createInterviewSchema.safeParse(await req.json().catch(() => null))
    if (!parsed.success) {
      return fail('INVALID_BODY', parsed.error.issues[0]?.message ?? '参数格式错误')
    }

    const data = parsed.data
    const application = await prisma.application.findFirst({
      where: { id: data.applicationId, userId: auth.userId },
      select: { id: true },
    })
    if (!application) return fail('NOT_FOUND', '关联岗位不存在', 404)

    const created = await prisma.interview.create({
      data: {
        userId: auth.userId,
        applicationId: application.id,
        round: data.round ?? null,
        interviewType: data.interviewType,
        scheduledAt: new Date(data.scheduledAt),
        duration: data.duration ?? null,
        format: data.format,
        location: toNullable(data.location),
        status: data.status ?? '待确认',
        feedback: toNullable(data.feedback),
        result: data.result ?? null,
      },
    })

    return ok(toClientInterview(created), 201)
  } catch (error) {
    return handleRouteError(error, 'POST /api/interviews')
  }
}
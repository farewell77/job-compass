import type { NextRequest } from 'next/server'
import { prisma } from '@/server/db'
import { assertServerEnv } from '@/server/env'
import { requireUser } from '@/server/auth'
import { fail, handleRouteError, ok } from '@/server/response'
import { updateInterviewSchema } from '@/server/validators/interview'
import { toClientInterview } from '@/server/serialize'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

interface RouteContext {
  params: { id: string }
}

function toNullable(value: string | undefined): string | null | undefined {
  if (value === undefined) return undefined
  const trimmed = value.trim()
  return trimmed.length === 0 ? null : trimmed
}

export async function PUT(req: NextRequest, { params }: RouteContext) {
  try {
    assertServerEnv()
    const auth = await requireUser()
    if (!auth.ok) return auth.response

    const existing = await prisma.interview.findFirst({
      where: { id: params.id, userId: auth.userId },
    })
    if (!existing) return fail('NOT_FOUND', '面试记录不存在', 404)

    const parsed = updateInterviewSchema.safeParse(await req.json().catch(() => null))
    if (!parsed.success) {
      return fail('INVALID_BODY', parsed.error.issues[0]?.message ?? '参数格式错误')
    }

    const data = parsed.data
    if (data.applicationId !== undefined) {
      const application = await prisma.application.findFirst({
        where: { id: data.applicationId, userId: auth.userId },
        select: { id: true },
      })
      if (!application) return fail('NOT_FOUND', '关联岗位不存在', 404)
    }

    const updated = await prisma.interview.update({
      where: { id: existing.id },
      data: {
        applicationId: data.applicationId,
        interviewType: data.interviewType,
        round: data.round === undefined ? undefined : data.round,
        scheduledAt: data.scheduledAt === undefined ? undefined : new Date(data.scheduledAt),
        duration: data.duration === undefined ? undefined : data.duration,
        format: data.format,
        location: toNullable(data.location),
        status: data.status,
        feedback: toNullable(data.feedback),
        result: data.result === undefined ? undefined : data.result,
      },
    })

    return ok(toClientInterview(updated))
  } catch (error) {
    return handleRouteError(error, 'PUT /api/interviews/[id]')
  }
}

export async function DELETE(_req: NextRequest, { params }: RouteContext) {
  try {
    assertServerEnv()
    const auth = await requireUser()
    if (!auth.ok) return auth.response

    const existing = await prisma.interview.findFirst({
      where: { id: params.id, userId: auth.userId },
      select: { id: true },
    })
    if (!existing) return fail('NOT_FOUND', '面试记录不存在', 404)

    await prisma.interview.delete({ where: { id: existing.id } })
    return ok({ success: true })
  } catch (error) {
    return handleRouteError(error, 'DELETE /api/interviews/[id]')
  }
}
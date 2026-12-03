import type { NextRequest } from 'next/server'
import { prisma } from '@/server/db'
import { assertServerEnv } from '@/server/env'
import { requireUser } from '@/server/auth'
import { fail, handleRouteError, ok } from '@/server/response'
import {
  applyStatusTransition,
  canTransition,
  isAppStatus,
  parseHistory,
  stringifyHistory,
} from '@/lib/status'
import { updateStatusSchema } from '@/server/validators/application'
import { toClientApplication } from '@/server/serialize'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

interface RouteContext {
  params: { id: string }
}

export async function PATCH(req: NextRequest, { params }: RouteContext) {
  try {
    assertServerEnv()
    const auth = await requireUser()
    if (!auth.ok) return auth.response

    const application = await prisma.application.findFirst({
      where: { id: params.id, userId: auth.userId },
    })
    if (!application) return fail('NOT_FOUND', '岗位不存在', 404)

    const parsed = updateStatusSchema.safeParse(await req.json().catch(() => null))
    if (!parsed.success) {
      return fail('INVALID_BODY', parsed.error.issues[0]?.message ?? '参数格式错误')
    }

    if (!isAppStatus(application.status)) {
      return fail('INTERNAL_ERROR', '数据状态异常', 500)
    }

    const { to, note } = parsed.data
    if (!canTransition(application.status, to)) {
      return fail('INVALID_STATUS_TRANSITION', `不允许从「${application.status}」变更为「${to}」`, 400)
    }

    if (to === '已接受') {
      const accepted = await prisma.application.findFirst({
        where: {
          userId: auth.userId,
          status: '已接受',
          id: { not: application.id },
        },
        select: { companyName: true, jobTitle: true },
      })
      if (accepted) {
        return fail(
          'ACCEPTED_OFFER_EXISTS',
          `当前已接受「${accepted.companyName} · ${accepted.jobTitle}」，每个账号只能接受一个 Offer`,
          409,
        )
      }
    }

    const history = parseHistory(application.statusHistory)
    const nextHistory = applyStatusTransition(history, to, note ?? '', new Date().toISOString())

    const updated = await prisma.application.update({
      where: { id: application.id },
      data: {
        status: to,
        statusHistory: stringifyHistory(nextHistory),
        appliedAt:
          to === '待投递'
            ? null
            : application.appliedAt ?? (to === '已投递' ? new Date() : null),
      },
    })

    return ok(toClientApplication(updated))
  } catch (error) {
    return handleRouteError(error, 'PATCH /api/applications/[id]/status')
  }
}
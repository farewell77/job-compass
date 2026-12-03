import type { NextRequest } from 'next/server'
import { prisma } from '@/server/db'
import { assertServerEnv } from '@/server/env'
import { requireUser } from '@/server/auth'
import { fail, handleRouteError, ok } from '@/server/response'
import { consumeAiQuota } from '@/server/ai/rate-limit'
import { generatePrepQuestions } from '@/server/prep'
import { toClientPrepQuestion } from '@/server/serialize'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

interface RouteContext {
  params: { id: string }
}

export async function GET(_req: NextRequest, { params }: RouteContext) {
  try {
    assertServerEnv()
    const auth = await requireUser()
    if (!auth.ok) return auth.response

    const application = await prisma.application.findFirst({
      where: { id: params.id, userId: auth.userId },
      select: { id: true },
    })
    if (!application) return fail('NOT_FOUND', '岗位不存在', 404)

    const record = await prisma.prepQuestion.findFirst({
      where: { applicationId: params.id, userId: auth.userId },
      orderBy: { generatedAt: 'desc' },
    })

    return ok(record ? toClientPrepQuestion(record) : null)
  } catch (error) {
    return handleRouteError(error, 'GET /api/applications/[id]/prep-questions')
  }
}

export async function POST(_req: NextRequest, { params }: RouteContext) {
  try {
    assertServerEnv()
    const auth = await requireUser()
    if (!auth.ok) return auth.response

    if (!consumeAiQuota(auth.userId)) {
      return fail('RATE_LIMITED', 'AI 请求过于频繁，请一分钟后再试', 429)
    }

    const result = await generatePrepQuestions(auth.userId, params.id)
    if (!result) return fail('NOT_FOUND', '岗位不存在', 404)

    return ok({
      ...result.payload,
      model: result.model,
      generatedAt: result.generatedAt,
      fallback: result.fallback,
    })
  } catch (error) {
    return handleRouteError(error, 'POST /api/applications/[id]/prep-questions')
  }
}
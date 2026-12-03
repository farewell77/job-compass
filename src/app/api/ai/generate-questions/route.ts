import type { NextRequest } from 'next/server'
import { assertServerEnv, isMockAiMode } from '@/server/env'
import { requireUser } from '@/server/auth'
import { fail, handleRouteError, ok } from '@/server/response'
import { consumeAiQuota } from '@/server/ai/rate-limit'
import { generatePrepQuestions } from '@/server/prep'
import { generateQuestionsRequestSchema } from '@/server/validators/ai'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  try {
    assertServerEnv()
    const auth = await requireUser()
    if (!auth.ok) return auth.response

    if (!consumeAiQuota(auth.userId)) {
      return fail('RATE_LIMITED', 'AI 请求过于频繁，请一分钟后再试', 429)
    }

    const parsed = generateQuestionsRequestSchema.safeParse(await req.json().catch(() => null))
    if (!parsed.success) {
      return fail('INVALID_BODY', parsed.error.issues[0]?.message ?? '参数格式错误')
    }

    const result = await generatePrepQuestions(auth.userId, parsed.data.applicationId)
    if (!result) return fail('NOT_FOUND', '岗位不存在', 404)

    const fallback = isMockAiMode() ? false : result.fallback

    return ok({
      ...result.payload,
      model: result.model,
      generatedAt: result.generatedAt,
      fallback,
    })
  } catch (error) {
    return handleRouteError(error, 'POST /api/ai/generate-questions')
  }
}
import type { NextRequest } from 'next/server'
import { prisma } from '@/server/db'
import { assertServerEnv, isMockAiMode } from '@/server/env'
import { requireUser } from '@/server/auth'
import { fail, handleRouteError, ok } from '@/server/response'
import { callAI } from '@/server/ai/call-ai'
import { buildParseEmailMessages } from '@/server/ai/prompts'
import { findMatchCandidates, parseEmailByRules } from '@/server/ai/email-parser'
import { parseEmailRequestSchema, parseEmailResultSchema } from '@/server/validators/ai'
import { consumeAiQuota } from '@/server/ai/rate-limit'
import type { MatchCandidate, ParseEmailResult } from '@/types'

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

    const parsed = parseEmailRequestSchema.safeParse(await req.json().catch(() => null))
    if (!parsed.success) {
      return fail('INVALID_BODY', parsed.error.issues[0]?.message ?? '参数格式错误')
    }

    const { emailText } = parsed.data
    const applications = await prisma.application.findMany({ where: { userId: auth.userId } })
    const rule = parseEmailByRules(emailText, applications)

    const aiResult = await callAI<ParseEmailResult>({
      messages: buildParseEmailMessages(emailText),
      schema: parseEmailResultSchema,
      fallback: () => rule.result,
    })

    const result = aiResult.data
    const candidates: MatchCandidate[] = findMatchCandidates(
      result.companyName,
      result.jobTitle,
      applications,
    )

    const fallback = isMockAiMode() ? false : aiResult.fallback

    return ok({
      result: { ...result, fallback },
      candidates,
      fallback,
    })
  } catch (error) {
    return handleRouteError(error, 'POST /api/ai/parse-email')
  }
}
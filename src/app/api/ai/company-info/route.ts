import type { NextRequest } from 'next/server'
import { assertServerEnv, isMockAiMode } from '@/server/env'
import { requireUser } from '@/server/auth'
import { fail, handleRouteError, ok } from '@/server/response'
import { callAI } from '@/server/ai/call-ai'
import { buildCompanyInfoMessages } from '@/server/ai/prompts'
import { FALLBACK_COMPANY_INFO } from '@/server/ai/fallback'
import { companyInfoRequestSchema, companyInfoSchema } from '@/server/validators/ai'
import { consumeAiQuota } from '@/server/ai/rate-limit'
import type { CompanyInfo } from '@/server/validators/ai'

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

    const parsed = companyInfoRequestSchema.safeParse(await req.json().catch(() => null))
    if (!parsed.success) {
      return fail('INVALID_BODY', parsed.error.issues[0]?.message ?? '参数格式错误')
    }

    const result = await callAI<CompanyInfo>({
      messages: buildCompanyInfoMessages(parsed.data.companyName),
      schema: companyInfoSchema,
      fallback: () => FALLBACK_COMPANY_INFO,
    })

    return ok({ ...result.data, fallback: isMockAiMode() ? false : result.fallback })
  } catch (error) {
    return handleRouteError(error, 'POST /api/ai/company-info')
  }
}
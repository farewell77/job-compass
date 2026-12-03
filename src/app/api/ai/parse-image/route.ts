import type { NextRequest } from 'next/server'
import { prisma } from '@/server/db'
import { assertServerEnv, isMockAiMode } from '@/server/env'
import { requireUser } from '@/server/auth'
import { fail, handleRouteError, ok } from '@/server/response'
import { callAI } from '@/server/ai/call-ai'
import { FALLBACK_PARSE } from '@/server/ai/fallback'
import { buildParseEmailMessages } from '@/server/ai/prompts'
import { findMatchCandidates, parseEmailByRules } from '@/server/ai/email-parser'
import { consumeAiQuota } from '@/server/ai/rate-limit'
import { parseEmailResultSchema } from '@/server/validators/ai'
import { estimateBase64Bytes, parseImageRequestSchema } from '@/server/ai/vision-schema'
import { transcribeImage } from '@/server/ai/vision'
import type { MatchCandidate, ParseEmailResult } from '@/types'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const DEFAULT_MAX_IMAGE_BYTES = 2_097_152

function readMaxImageBytes(): number {
  const raw = Number(process.env.VISION_MAX_BYTES ?? DEFAULT_MAX_IMAGE_BYTES)
  if (!Number.isFinite(raw)) return DEFAULT_MAX_IMAGE_BYTES
  return Math.min(10_000_000, Math.max(1024, Math.floor(raw)))
}

function fallbackPayload(): {
  text: string
  result: ParseEmailResult & { fallback: boolean }
  candidates: MatchCandidate[]
  fallback: boolean
} {
  return {
    text: '',
    result: { ...FALLBACK_PARSE, fallback: true },
    candidates: [],
    fallback: true,
  }
}

export async function POST(req: NextRequest) {
  try {
    assertServerEnv()
    const auth = await requireUser()
    if (!auth.ok) return auth.response

    if (!consumeAiQuota(auth.userId)) {
      return fail('RATE_LIMITED', 'AI 请求过于频繁，请一分钟后再试', 429)
    }

    const parsed = parseImageRequestSchema.safeParse(await req.json().catch(() => null))
    if (!parsed.success) {
      return fail('INVALID_BODY', parsed.error.issues[0]?.message ?? '参数格式错误')
    }

    const { imageBase64, mimeType } = parsed.data
    if (estimateBase64Bytes(imageBase64) > readMaxImageBytes()) {
      return fail('IMAGE_TOO_LARGE', '截图体积过大，请压缩或截取局部后重试', 413)
    }

    const vision = await transcribeImage(imageBase64, mimeType)
    if (vision.fallback) {
      return ok(fallbackPayload())
    }
    if (vision.text.trim().length === 0) {
      return fail('IMAGE_UNREADABLE', '没有识别到招聘文字，请重新截图或改用粘贴文本', 422)
    }

    const applications = await prisma.application.findMany({ where: { userId: auth.userId } })
    const rule = parseEmailByRules(vision.text, applications)

    const aiResult = await callAI<ParseEmailResult>({
      messages: buildParseEmailMessages(vision.text),
      schema: parseEmailResultSchema,
      fallback: () => rule.result,
    })

    const result = aiResult.data
    const candidates = findMatchCandidates(result.companyName, result.jobTitle, applications)
    const fallback = isMockAiMode() ? false : aiResult.fallback

    return ok({
      text: vision.text,
      result: { ...result, fallback },
      candidates,
      fallback,
      model: aiResult.model,
    })
  } catch (error) {
    return handleRouteError(error, 'POST /api/ai/parse-image')
  }
}
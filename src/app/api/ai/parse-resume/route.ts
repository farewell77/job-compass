import type { NextRequest } from 'next/server'
import { assertServerEnv } from '@/server/env'
import { requireUser } from '@/server/auth'
import { fail, handleRouteError, ok } from '@/server/response'
import { consumeAiQuota } from '@/server/ai/rate-limit'
import { estimateBase64Bytes, parseImageRequestSchema } from '@/server/ai/vision-schema'
import { normalizeResume } from '@/server/ai/resume-normalize'
import { transcribeResumeImage } from '@/server/ai/vision'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const DEFAULT_MAX_IMAGE_BYTES = 2_097_152
const MAX_RESUME_TEXT_LENGTH = 20_000

function readMaxImageBytes(): number {
  const raw = Number(process.env.VISION_MAX_BYTES ?? DEFAULT_MAX_IMAGE_BYTES)
  if (!Number.isFinite(raw)) return DEFAULT_MAX_IMAGE_BYTES
  return Math.min(10_000_000, Math.max(1024, Math.floor(raw)))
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
      return fail('IMAGE_TOO_LARGE', '简历图片体积过大，请压缩或截取局部后重试', 413)
    }

    const vision = await transcribeResumeImage(imageBase64, mimeType)
    if (vision.fallback) {
      return fail('RESUME_RECOGNITION_FAILED', '简历识别服务繁忙，请改用粘贴文本', 503)
    }

    const text = vision.text.trim()
    if (text.length === 0) {
      return fail('RESUME_UNREADABLE', '没有识别到简历文字，请换一张清晰图片或改用粘贴文本', 422)
    }

    const normalized = await normalizeResume(text)

    return ok({
      text: text.slice(0, MAX_RESUME_TEXT_LENGTH),
      resumeText: normalized.resumeText,
      suggestions: normalized.suggestions,
      profile: normalized.profile,
      fallback: normalized.fallback,
      model: normalized.model,
    })
  } catch (error) {
    return handleRouteError(error, 'POST /api/ai/parse-resume')
  }
}
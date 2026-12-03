import type { NextRequest } from 'next/server'
import { z } from 'zod'
import { assertServerEnv } from '@/server/env'
import { requireUser } from '@/server/auth'
import { fail, handleRouteError, ok } from '@/server/response'
import { consumeAiQuota } from '@/server/ai/rate-limit'
import { extractPdfText } from '@/server/ai/resume-pdf'
import { normalizeResume } from '@/server/ai/resume-normalize'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const MAX_PDF_BYTES = 5 * 1024 * 1024
const MAX_RESUME_TEXT_LENGTH = 20_000

const parsePdfRequestSchema = z.object({
  fileBase64: z.string().trim().min(100, 'PDF 数据太短').max(7_000_000, 'PDF 数据过大'),
})

export async function POST(req: NextRequest) {
  try {
    assertServerEnv()
    const auth = await requireUser()
    if (!auth.ok) return auth.response

    if (!consumeAiQuota(auth.userId)) {
      return fail('RATE_LIMITED', 'AI 请求过于频繁，请一分钟后再试', 429)
    }

    const parsed = parsePdfRequestSchema.safeParse(await req.json().catch(() => null))
    if (!parsed.success) {
      return fail('INVALID_BODY', parsed.error.issues[0]?.message ?? '参数格式错误')
    }

    const buffer = Buffer.from(parsed.data.fileBase64, 'base64')
    if (buffer.length > MAX_PDF_BYTES) {
      return fail('PDF_TOO_LARGE', 'PDF 不能超过 5MB，请压缩后重试', 413)
    }
    if (buffer.length < 5 || buffer.subarray(0, 5).toString('utf8') !== '%PDF-') {
      return fail('INVALID_PDF', '文件不是有效的 PDF', 422)
    }

    try {
      const result = await extractPdfText(new Uint8Array(buffer))
      if (result.text.length === 0) {
        return fail(
          'PDF_NO_TEXT',
          '没有提取到简历文字，可能是扫描版 PDF，请上传图片截图或粘贴文本',
          422,
        )
      }

      const normalized = await normalizeResume(result.text)

      return ok({
        text: result.text.slice(0, MAX_RESUME_TEXT_LENGTH),
        resumeText: normalized.resumeText,
        suggestions: normalized.suggestions,
        profile: normalized.profile,
        pages: result.pages,
        fallback: normalized.fallback,
        model: normalized.model,
      })
    } catch (error) {
      console.error('[ai] pdf parse failed', error instanceof Error ? error.message : 'unknown')
      return fail('PDF_PARSE_FAILED', 'PDF 解析失败，请确认文件未加密或改用图片上传', 422)
    }
  } catch (error) {
    return handleRouteError(error, 'POST /api/ai/parse-resume-pdf')
  }
}
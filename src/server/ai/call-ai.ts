
import type { z } from 'zod'
import { isMockAiMode } from '@/server/env'
import { AI_TIMEOUT_MS, getProvider, type ChatJSONParams } from '@/server/ai/provider'

export interface CallAIOptions<T> {
  messages: ChatJSONParams['messages']
  schema: z.ZodType<T>
  fallback: () => T
  timeoutMs?: number
  temperature?: number
  maxAttempts?: number
}

export interface CallAIResult<T> {
  data: T
  fallback: boolean
  model: string
}

const RETRY_HINT = '上一次输出不是合法 JSON。请只输出符合字段定义的 JSON，不要输出解释文字。'

function logAiEvent(code: string): void {
  console.error('[ai]', code)

}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('AI_TIMEOUT')), timeoutMs)
    promise.then(
      (value) => {
        clearTimeout(timer)
        resolve(value)
      },
      (reason: unknown) => {
        clearTimeout(timer)
        reject(reason instanceof Error ? reason : new Error('AI_ERROR'))
      },
    )
  })
}

export function extractJson(raw: string): unknown {
  const trimmed = raw.trim()
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(trimmed)
  const candidate = fenced?.[1]?.trim() ?? trimmed

  try {
    return JSON.parse(candidate) as unknown
  } catch {
    const start = candidate.indexOf('{')
    const end = candidate.lastIndexOf('}')
    if (start >= 0 && end > start) {
      return JSON.parse(candidate.slice(start, end + 1)) as unknown
    }
    throw new Error('AI_JSON_PARSE_FAILED')
  }
}

export async function callAI<T>(options: CallAIOptions<T>): Promise<CallAIResult<T>> {
  const { messages, schema, fallback, timeoutMs = AI_TIMEOUT_MS, temperature, maxAttempts = 2 } = options

  if (isMockAiMode()) {
    return { data: fallback(), fallback: true, model: 'mock' }
  }

  let providerName = 'unknown'
  let lastErrorCode = 'AI_UNKNOWN'

  try {
    const provider = getProvider()
    providerName = provider.name

    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      const payloadMessages =
        attempt === 0
          ? messages
          : [...messages, { role: 'user' as const, content: RETRY_HINT }]
      try {
        const raw = await withTimeout(
          provider.chatJSON({ messages: payloadMessages, temperature, timeoutMs }),
          timeoutMs,
        )
        const parsed = schema.safeParse(extractJson(raw))
        if (parsed.success) {
          return { data: parsed.data, fallback: false, model: provider.name }
        }
        lastErrorCode = 'AI_SCHEMA_INVALID'
        const issues = parsed.error.issues
          .slice(0, 6)
          .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
          .join(' | ')
        logAiEvent(`schema invalid on attempt ${attempt + 1} ${issues}`)
      } catch (reason) {
        lastErrorCode = reason instanceof Error ? reason.message : 'AI_ERROR'
        logAiEvent(`request failed on attempt ${attempt + 1} ${lastErrorCode}`)
      }
    }
  } catch (reason) {
    lastErrorCode = reason instanceof Error ? reason.message : 'AI_PROVIDER_INIT_FAILED'
    logAiEvent(`provider 初始化失败 ${lastErrorCode}`)
  }

  logAiEvent(`fallback ${providerName} ${lastErrorCode}`)
  return { data: fallback(), fallback: true, model: providerName }
}
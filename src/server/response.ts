import { NextResponse } from 'next/server'
import { EnvError } from '@/server/env'
import { resolveKnownError } from '@/server/error-mapping'

export function ok<T>(data: T, status = 200): NextResponse {
  return NextResponse.json({ ok: true, data }, { status })
}

export function fail(code: string, message: string, status = 400): NextResponse {
  return NextResponse.json({ ok: false, error: { code, message } }, { status })
}

export function handleRouteError(error: unknown, scope: string): NextResponse {
  if (error instanceof EnvError) {
    return fail('INTERNAL_ERROR', error.message, 500)
  }

  const known = resolveKnownError(error)
  if (known) {
    console.error(`[api] ${scope}: ${known.code}`)
    return fail(known.code, known.message, known.status)
  }

  console.error(`[api] ${scope}:`, error instanceof Error ? error.message : 'unknown error')
  return fail('INTERNAL_ERROR', ERROR_MESSAGES.INTERNAL_ERROR, 500)
}

export const ERROR_MESSAGES = {
  INVALID_BODY: '参数格式错误',
  INVALID_STATUS_TRANSITION: '非法状态流转',
  UNAUTHORIZED: '未登录或登录已过期',
  FORBIDDEN: '没有操作权限',
  NOT_FOUND: '资源不存在',
  DUPLICATE_EMAIL: '该邮箱已注册',
  AI_INVALID_OUTPUT: 'AI 返回格式异常',
  RATE_LIMITED: '请求过于频繁，请稍后再试',
  INTERNAL_ERROR: '服务器开小差了，请稍后重试',
} as const
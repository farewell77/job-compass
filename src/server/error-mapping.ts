export interface KnownError {
  code: string
  message: string
  status: number
}

const PRISMA_ERRORS: Record<string, KnownError> = {
  P2002: { code: 'DUPLICATE_RESOURCE', message: '数据已存在，请勿重复提交', status: 409 },
  P2025: { code: 'NOT_FOUND', message: '资源不存在或已被删除', status: 404 },
  P2003: { code: 'FOREIGN_KEY_VIOLATION', message: '关联的数据不存在', status: 400 },
}

function extractCode(error: unknown): string | null {
  if (typeof error !== 'object' || error === null) return null
  const value = (error as { code?: unknown }).code
  return typeof value === 'string' ? value : null
}

export function resolveKnownError(error: unknown): KnownError | null {
  const code = extractCode(error)
  if (!code) return null
  return PRISMA_ERRORS[code] ?? null
}
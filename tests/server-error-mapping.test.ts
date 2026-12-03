import { describe, expect, it } from 'vitest'
import { resolveKnownError } from '@/server/error-mapping'

describe('Prisma 错误映射', () => {
  it('唯一约束冲突 P2002 映射为 409', () => {
    const result = resolveKnownError({ code: 'P2002', meta: { target: ['email'] } })
    expect(result).toEqual({
      code: 'DUPLICATE_RESOURCE',
      message: '数据已存在，请勿重复提交',
      status: 409,
    })
  })

  it('记录不存在 P2025 映射为 404', () => {
    const result = resolveKnownError({ code: 'P2025' })
    expect(result).toEqual({
      code: 'NOT_FOUND',
      message: '资源不存在或已被删除',
      status: 404,
    })
  })

  it('外键约束 P2003 映射为 400', () => {
    const result = resolveKnownError({ code: 'P2003' })
    expect(result?.status).toBe(400)
    expect(result?.code).toBe('FOREIGN_KEY_VIOLATION')
  })

  it('普通 Error 不匹配已知错误', () => {
    expect(resolveKnownError(new Error('boom'))).toBeNull()
  })

  it('非对象或未知错误码返回 null', () => {
    expect(resolveKnownError(null)).toBeNull()
    expect(resolveKnownError('P2002')).toBeNull()
    expect(resolveKnownError({ code: 'P9999' })).toBeNull()
    expect(resolveKnownError({ message: 'no code' })).toBeNull()
  })
})
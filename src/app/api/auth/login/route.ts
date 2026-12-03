import type { NextRequest } from 'next/server'
import bcrypt from 'bcryptjs'
import { prisma } from '@/server/db'
import { assertServerEnv } from '@/server/env'
import { signToken, setAuthCookie } from '@/server/auth'
import { fail, handleRouteError, ok } from '@/server/response'
import { loginSchema } from '@/server/validators/auth'
import { toClientUser } from '@/server/serialize'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  try {
    assertServerEnv()

    const parsed = loginSchema.safeParse(await req.json().catch(() => null))
    if (!parsed.success) {
      return fail('INVALID_BODY', parsed.error.issues[0]?.message ?? '参数格式错误')
    }

    const { email, password } = parsed.data
    const user = await prisma.user.findUnique({ where: { email } })

    if (!user) return fail('UNAUTHORIZED', '邮箱或密码错误', 401)

    const matched = await bcrypt.compare(password, user.passwordHash)
    if (!matched) return fail('UNAUTHORIZED', '邮箱或密码错误', 401)

    const token = await signToken(user.id)
    const response = ok({ user: toClientUser(user) })
    setAuthCookie(response, token)
    return response
  } catch (error) {
    return handleRouteError(error, 'POST /api/auth/login')
  }
}
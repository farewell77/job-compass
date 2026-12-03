import type { NextRequest } from 'next/server'
import bcrypt from 'bcryptjs'
import { prisma } from '@/server/db'
import { assertServerEnv } from '@/server/env'
import { signToken, setAuthCookie } from '@/server/auth'
import { fail, handleRouteError, ok } from '@/server/response'
import { registerSchema } from '@/server/validators/auth'
import { toClientUser } from '@/server/serialize'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  try {
    assertServerEnv()

    const parsed = registerSchema.safeParse(await req.json().catch(() => null))
    if (!parsed.success) {
      return fail('INVALID_BODY', parsed.error.issues[0]?.message ?? '参数格式错误')
    }

    const { name, email, password } = parsed.data

    const existing = await prisma.user.findUnique({ where: { email } })
    if (existing) return fail('DUPLICATE_EMAIL', '该邮箱已注册，请直接登录', 409)

    const passwordHash = await bcrypt.hash(password, 10)
    const user = await prisma.user.create({ data: { name, email, passwordHash } })

    const token = await signToken(user.id)
    const response = ok({ user: toClientUser(user) }, 201)
    setAuthCookie(response, token)
    return response
  } catch (error) {
    return handleRouteError(error, 'POST /api/auth/register')
  }
}
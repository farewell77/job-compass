import type { NextRequest } from 'next/server'
import { prisma } from '@/server/db'
import { assertServerEnv } from '@/server/env'
import { requireUser } from '@/server/auth'
import { fail, handleRouteError, ok } from '@/server/response'
import { updateProfileSchema } from '@/server/validators/auth'
import { toClientUser } from '@/server/serialize'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function emptyToNull(value: string | undefined): string | null | undefined {
  if (value === undefined) return undefined
  const trimmed = value.trim()
  return trimmed.length === 0 ? null : trimmed
}

export async function GET() {
  try {
    assertServerEnv()
    const auth = await requireUser()
    if (!auth.ok) return auth.response

    const user = await prisma.user.findFirst({ where: { id: auth.userId } })
    if (!user) return fail('UNAUTHORIZED', '账号不存在，请重新登录', 401)

    const [totalApplications, interviewing, offers] = await prisma.$transaction([
      prisma.application.count({ where: { userId: auth.userId } }),
      prisma.application.count({ where: { userId: auth.userId, status: '面试中' } }),
      prisma.application.count({ where: { userId: auth.userId, status: { in: ['Offer', '已接受'] } } }),
    ])

    return ok({
      user: toClientUser(user),
      stats: { totalApplications, interviewing, offers },
    })
  } catch (error) {
    return handleRouteError(error, 'GET /api/auth/me')
  }
}

export async function PUT(req: NextRequest) {
  try {
    assertServerEnv()
    const auth = await requireUser()
    if (!auth.ok) return auth.response

    const parsed = updateProfileSchema.safeParse(await req.json().catch(() => null))
    if (!parsed.success) {
      return fail('INVALID_BODY', parsed.error.issues[0]?.message ?? '参数格式错误')
    }

    const existing = await prisma.user.findFirst({ where: { id: auth.userId } })
    if (!existing) return fail('NOT_FOUND', '用户不存在', 404)

    const { name, education, major, graduateYear, contactEmail, resumeText } = parsed.data
    const updated = await prisma.user.update({
      where: { id: auth.userId },
      data: {
        name,
        education: emptyToNull(education),
        major: emptyToNull(major),
        graduateYear: graduateYear ?? null,
        contactEmail: emptyToNull(contactEmail),
        resumeText: emptyToNull(resumeText),
      },
    })

    return ok(toClientUser(updated))
  } catch (error) {
    return handleRouteError(error, 'PUT /api/auth/me')
  }
}
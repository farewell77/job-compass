import type { NextRequest } from 'next/server'
import { prisma } from '@/server/db'
import { assertServerEnv } from '@/server/env'
import { requireUser } from '@/server/auth'
import { fail, handleRouteError, ok } from '@/server/response'
import { updateApplicationSchema } from '@/server/validators/application'
import { toClientApplication, toClientInterview, toClientPrepQuestion } from '@/server/serialize'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

interface RouteContext {
  params: { id: string }
}

function toNullable(value: string | undefined): string | null | undefined {
  if (value === undefined) return undefined
  const trimmed = value.trim()
  return trimmed.length === 0 ? null : trimmed
}

export async function GET(_req: NextRequest, { params }: RouteContext) {
  try {
    assertServerEnv()
    const auth = await requireUser()
    if (!auth.ok) return auth.response

    const application = await prisma.application.findFirst({
      where: { id: params.id, userId: auth.userId },
      include: {
        interviews: { orderBy: { scheduledAt: 'asc' } },
        prepQuestions: { orderBy: { generatedAt: 'desc' }, take: 1 },
      },
    })
    if (!application) return fail('NOT_FOUND', '岗位不存在', 404)

    const prepQuestion = application.prepQuestions[0]

    return ok({
      application: toClientApplication(application),
      interviews: application.interviews.map(toClientInterview),
      prepQuestion: prepQuestion ? toClientPrepQuestion(prepQuestion) : null,
    })
  } catch (error) {
    return handleRouteError(error, 'GET /api/applications/[id]')
  }
}

export async function PUT(req: NextRequest, { params }: RouteContext) {
  try {
    assertServerEnv()
    const auth = await requireUser()
    if (!auth.ok) return auth.response

    const existing = await prisma.application.findFirst({
      where: { id: params.id, userId: auth.userId },
    })
    if (!existing) return fail('NOT_FOUND', '岗位不存在', 404)

    const parsed = updateApplicationSchema.safeParse(await req.json().catch(() => null))
    if (!parsed.success) {
      return fail('INVALID_BODY', parsed.error.issues[0]?.message ?? '参数格式错误')
    }

    const { companyName, jobTitle, channel, jdText, salaryRange, location, tags, note } = parsed.data
    const updated = await prisma.application.update({
      where: { id: existing.id },
      data: {
        companyName,
        jobTitle,
        channel,
        jdText: toNullable(jdText),
        salaryRange: toNullable(salaryRange),
        location: toNullable(location),
        tags: tags === undefined ? undefined : tags.trim(),
        note: toNullable(note),
      },
    })

    return ok(toClientApplication(updated))
  } catch (error) {
    return handleRouteError(error, 'PUT /api/applications/[id]')
  }
}

export async function DELETE(_req: NextRequest, { params }: RouteContext) {
  try {
    assertServerEnv()
    const auth = await requireUser()
    if (!auth.ok) return auth.response

    const existing = await prisma.application.findFirst({
      where: { id: params.id, userId: auth.userId },
    })
    if (!existing) return fail('NOT_FOUND', '岗位不存在', 404)

    await prisma.$transaction([
      prisma.interview.deleteMany({ where: { applicationId: existing.id, userId: auth.userId } }),
      prisma.prepQuestion.deleteMany({ where: { applicationId: existing.id, userId: auth.userId } }),
      prisma.application.delete({ where: { id: existing.id } }),
    ])

    return ok({ success: true })
  } catch (error) {
    return handleRouteError(error, 'DELETE /api/applications/[id]')
  }
}
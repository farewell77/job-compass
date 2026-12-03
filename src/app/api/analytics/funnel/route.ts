import { prisma } from '@/server/db'
import { assertServerEnv } from '@/server/env'
import { requireUser } from '@/server/auth'
import { handleRouteError, ok } from '@/server/response'
import { computeFunnelData } from '@/server/analytics'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    assertServerEnv()
    const auth = await requireUser()
    if (!auth.ok) return auth.response

    const applications = await prisma.application.findMany({
      where: { userId: auth.userId },
      orderBy: { updatedAt: 'desc' },
    })
    return ok(computeFunnelData(applications))
  } catch (error) {
    return handleRouteError(error, 'GET /api/analytics/funnel')
  }
}
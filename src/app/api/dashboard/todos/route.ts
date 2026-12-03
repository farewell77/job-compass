import { assertServerEnv } from '@/server/env'
import { requireUser } from '@/server/auth'
import { handleRouteError, ok } from '@/server/response'
import { getDashboardTodos } from '@/server/dashboard'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    assertServerEnv()
    const auth = await requireUser()
    if (!auth.ok) return auth.response

    return ok(await getDashboardTodos(auth.userId))
  } catch (error) {
    return handleRouteError(error, 'GET /api/dashboard/todos')
  }
}
import { clearAuthCookie } from '@/server/auth'
import { handleRouteError, ok } from '@/server/response'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST() {
  try {
    const response = ok({ success: true })
    clearAuthCookie(response)
    return response
  } catch (error) {
    return handleRouteError(error, 'POST /api/auth/logout')
  }
}
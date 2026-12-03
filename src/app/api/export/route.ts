import type { NextRequest } from 'next/server'
import { NextResponse } from 'next/server'
import { prisma } from '@/server/db'
import { assertServerEnv } from '@/server/env'
import { requireUser } from '@/server/auth'
import { fail, handleRouteError } from '@/server/response'
import { toClientApplication, toClientInterview } from '@/server/serialize'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function csvCell(value: string | number | null): string {
  if (value === null) return ''
  const text = String(value)
  if (text.includes(',') || text.includes('"') || text.includes('\n')) {
    return `"${text.replace(/"/g, '""')}"`
  }
  return text
}

export async function GET(req: NextRequest) {
  try {
    assertServerEnv()
    const auth = await requireUser()
    if (!auth.ok) return auth.response

    const format = req.nextUrl.searchParams.get('format') === 'csv' ? 'csv' : 'json'

    const [applications, interviews] = await Promise.all([
      prisma.application.findMany({ where: { userId: auth.userId }, orderBy: { updatedAt: 'desc' } }),
      prisma.interview.findMany({ where: { userId: auth.userId }, orderBy: { scheduledAt: 'asc' } }),
    ])

    if (format === 'csv') {
      const header = ['公司', '岗位', '渠道', '状态', '地点', '薪资', '标签', '投递时间', '更新时间', '面试次数']
      const rows = applications.map((app) => {
        const count = interviews.filter((item) => item.applicationId === app.id).length
        return [
          app.companyName,
          app.jobTitle,
          app.channel,
          app.status,
          app.location,
          app.salaryRange,
          app.tags,
          app.appliedAt ? app.appliedAt.toISOString() : null,
          app.updatedAt.toISOString(),
          String(count),
        ]
      })
      const content = `\ufeff${[header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n')}`
      return new NextResponse(content, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="jobhunter-applications.csv"',
          'Cache-Control': 'no-store',
        },
      })
    }

    const payload = {
      applications: applications.map(toClientApplication),
      interviews: interviews.map(toClientInterview),
    }
    return new NextResponse(JSON.stringify(payload, null, 2), {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': 'attachment; filename="jobhunter-compass.json"',
        'Cache-Control': 'no-store',
      },
    })
  } catch (error) {
    return handleRouteError(error, 'GET /api/export')
  }
}
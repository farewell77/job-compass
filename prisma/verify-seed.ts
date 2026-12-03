import { PrismaClient } from '@prisma/client'
import { APP_STATUS, TRANSITIONS, isAppStatus, parseHistory } from '../src/lib/status'

const prisma = new PrismaClient()

const failures: string[] = []

function assert(condition: boolean, message: string): void {
  if (condition) {
    console.log(`  ✓ ${message}`)
    return
  }
  failures.push(message)
  console.error(`  ✗ ${message}`)
}

function envInt(name: string, fallback: number, min: number, max: number): number {
  const raw = Number(process.env[name] ?? fallback)
  if (!Number.isFinite(raw)) return fallback
  return Math.min(max, Math.max(min, Math.floor(raw)))
}

function categoryOf(tags: string): string {
  return tags.split(',')[0]?.trim() || '未分类'
}

async function main(): Promise<void> {
  const expectedUsers = envInt('SEED_USER_COUNT', 12, 1, 50)
  const demoCount = envInt('SEED_DEMO_COUNT', envInt('SEED_COUNT', 83, 20, 200), 20, 200)
  const perUser = envInt('SEED_PER_USER', 75, 20, 200)

  const demo = await prisma.user.findUnique({ where: { email: 'demo@example.com' } })
  assert(demo !== null, '演示账号 demo@example.com 存在')
  if (!demo) return

  const users = await prisma.user.findMany({
    where: { email: { endsWith: '@example.com' } },
    orderBy: { email: 'asc' },
  })
  assert(users.length === expectedUsers, `种子账号数等于 ${expectedUsers}（当前 ${users.length}）`)

  const allCategories = new Set<string>()
  const problems: string[] = []
  let totalApplications = 0
  let totalInterviews = 0

  console.log('\n[verify:seed] 账号概览：')

  for (const user of users) {
    const applications = await prisma.application.findMany({ where: { userId: user.id } })
    const interviews = await prisma.interview.findMany({ where: { userId: user.id } })
    totalApplications += applications.length
    totalInterviews += interviews.length

    const isDemo = user.email === 'demo@example.com'
    if (isDemo) {
      if (applications.length !== demoCount) {
        problems.push(`${user.email} 岗位数应为 ${demoCount}，实际 ${applications.length}`)
      }
    } else {
      const min = Math.max(1, perUser - 10)
      const max = perUser + 10
      if (applications.length < min || applications.length > max) {
        problems.push(`${user.email} 岗位数应在 ${min}–${max}，实际 ${applications.length}`)
      }
    }

    const counts = new Map<string, number>()
    APP_STATUS.forEach((status) => counts.set(status, 0))
    applications.forEach((item) => {
      counts.set(item.status, (counts.get(item.status) ?? 0) + 1)
    })

    const sum = APP_STATUS.reduce((acc, status) => acc + (counts.get(status) ?? 0), 0)
    if (sum !== applications.length) {
      problems.push(`${user.email} 状态计数之和 ${sum} ≠ 岗位数 ${applications.length}`)
    }

    const missing = APP_STATUS.filter((status) => (counts.get(status) ?? 0) === 0)
    if (missing.length > 0) {
      problems.push(`${user.email} 缺少状态：${missing.join('、')}`)
    }

    const offers = (counts.get('Offer') ?? 0) + (counts.get('已接受') ?? 0)
    if (offers === 0) problems.push(`${user.email} 没有 Offer / 已接受`)

    const acceptedCount = counts.get('已接受') ?? 0
    if (acceptedCount > 1) {
      problems.push(`${user.email} 已接受岗位超过 1 个（${acceptedCount}）`)
    }

    const now = Date.now()
    const future = interviews.filter(
      (item) => item.scheduledAt.getTime() >= now && item.status !== '已取消',
    )
    if (future.length === 0) problems.push(`${user.email} 没有未到期的面试`)

    const applicationIds = new Set(applications.map((item) => item.id))
    const orphan = interviews.filter(
      (item) => !applicationIds.has(item.applicationId) || item.userId !== user.id,
    )
    if (orphan.length > 0) problems.push(`${user.email} 面试归属异常 ${orphan.length} 条`)

    const invalidTransitions = applications.flatMap((application) => {
      const history = parseHistory(application.statusHistory)
      const bad: string[] = []
      for (let index = 1; index < history.length; index += 1) {
        const from = history[index - 1]?.status
        const to = history[index]?.status
        if (
          !from ||
          !to ||
          !isAppStatus(from) ||
          !isAppStatus(to) ||
          !TRANSITIONS[from].includes(to)
        ) {
          bad.push(`${from ?? '?'}→${to ?? '?'}`)
        }
      }
      return bad
    })
    if (invalidTransitions.length > 0) {
      problems.push(`${user.email} 存在非法状态转移 ${invalidTransitions.length} 条`)
    }

    const categories = new Set(applications.map((item) => categoryOf(item.tags)))
    categories.forEach((category) => allCategories.add(category))

    console.log(
      `  ${isDemo ? '★' : '·'} ${user.email}：${applications.length} 条 / ${interviews.length} 场 / ${categories.size} 类`,
    )
  }

  assert(problems.length === 0, `各账号数据完整性（异常 ${problems.length} 项）`)
  problems.slice(0, 10).forEach((item) => console.error(`     ${item}`))

  assert(
    allCategories.size === 6,
    `全局覆盖 6 类单位性质（当前 ${allCategories.size}：${[...allCategories].join('、')}）`,
  )

  console.log(
    `\n[verify:seed] 汇总：${users.length} 个账号 / ${totalApplications} 条岗位 / ${totalInterviews} 场面试`,
  )

  const demoApplications = await prisma.application.findMany({ where: { userId: demo.id } })
  const reached = (stage: string): number =>
    demoApplications.filter((item) =>
      parseHistory(item.statusHistory).some((record) => record.status === stage),
    ).length

  const written = reached('笔试')
  const interviewed = reached('面试中')
  const offer = reached('Offer')
  const conversion = {
    totalToWritten:
      demoApplications.length === 0 ? 0 : written / demoApplications.length,
    writtenToInterviewed:
      Math.max(written, interviewed) === 0 ? 0 : interviewed / Math.max(written, interviewed),
    interviewedToOffer:
      Math.max(interviewed, offer) === 0 ? 0 : offer / Math.max(interviewed, offer),
  }

  console.log('\n[verify:seed] demo 漏斗（基于 statusHistory）：')
  console.log(`  岗位总数：${demoApplications.length}`)
  console.log(`  曾进入笔试：${written}`)
  console.log(`  曾进入面试：${interviewed}`)
  console.log(`  Offer（含已接受）：${offer}`)
  console.log(
    `  转化率：${(conversion.totalToWritten * 100).toFixed(1)}% / ${(conversion.writtenToInterviewed * 100).toFixed(1)}% / ${(conversion.interviewedToOffer * 100).toFixed(1)}%\n`,
  )

  assert(written >= interviewed, `demo 曾进入笔试 ≥ 曾进入面试（${written} ≥ ${interviewed}）`)
  assert(interviewed >= offer, `demo 曾进入面试 ≥ Offer（${interviewed} ≥ ${offer}）`)

  const rates = [
    conversion.totalToWritten,
    conversion.writtenToInterviewed,
    conversion.interviewedToOffer,
  ]
  assert(
    rates.every((value) => value >= 0 && value <= 1),
    `demo 漏斗转化率均落在 0–1（${rates.map((value) => `${(value * 100).toFixed(1)}%`).join(' / ')}）`,
  )

  const [dbTotal, dbWritten, dbInterviewing, dbOffers] = await prisma.$transaction([
    prisma.application.count({ where: { userId: demo.id } }),
    prisma.application.count({ where: { userId: demo.id, status: '笔试' } }),
    prisma.application.count({ where: { userId: demo.id, status: '面试中' } }),
    prisma.application.count({
      where: { userId: demo.id, status: { in: ['Offer', '已接受'] } },
    }),
  ])

  assert(dbTotal === demoApplications.length, `demo 岗位总数卡片 = 岗位总数（${dbTotal}）`)
  assert(dbWritten > 0, `demo 首页「笔试中」卡片有数据（${dbWritten}）`)
  assert(dbInterviewing > 0, `demo 首页「面试中」卡片有数据（${dbInterviewing}）`)
  assert(dbOffers > 0, `demo 首页「Offer」卡片有数据（${dbOffers}）`)

  if (failures.length > 0) {
    console.error(`\n[verify:seed] 断言失败 ${failures.length} 项\n`)
    process.exitCode = 1
    return
  }

  console.log('\n[verify:seed] 全部断言通过 ✓\n')
}

main()
  .catch((error: unknown) => {
    console.error('[verify:seed] 执行失败：', error instanceof Error ? error.message : error)
    process.exitCode = 1
  })
  .finally(() => {
    void prisma.$disconnect()
  })
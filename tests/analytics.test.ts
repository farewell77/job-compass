import { describe, expect, it } from 'vitest'
import { buildSeedStore } from '@/mocks/seed-data'
import { parseHistory } from '@/lib/status'

describe('漏斗口径与种子数据一致性', () => {
  const store = buildSeedStore()

  function countReached(status: '笔试' | '面试中' | 'Offer'): number {
    return store.applications.filter((app) =>
      parseHistory(app.statusHistory).some((item) => item.status === status),
    ).length
  }

  it('种子数据覆盖 8 个状态与 5 个渠道', () => {
    const statuses = new Set(store.applications.map((app) => app.status))
    const channels = new Set(store.applications.map((app) => app.channel))
    expect(statuses.size).toBe(8)
    expect(channels.size).toBe(5)
  })

  it('漏斗四级逐级单调不增', () => {
    const total = store.applications.length
    const written = countReached('笔试')
    const interviewed = countReached('面试中')
    const offer = countReached('Offer')

    expect(total).toBeGreaterThan(0)
    expect(total).toBeGreaterThanOrEqual(written)
    expect(written).toBeGreaterThanOrEqual(interviewed)
    expect(interviewed).toBeGreaterThanOrEqual(offer)
  })

  it('漏斗基于 history 而非当前状态', () => {
    const rejectedAfterInterview = store.applications.filter(
      (app) => app.status === '已拒绝' && parseHistory(app.statusHistory).some((item) => item.status === '面试中'),
    )
    expect(rejectedAfterInterview.length).toBeGreaterThan(0)

    const interviewed = countReached('面试中')
    const currentInterviewing = store.applications.filter((app) => app.status === '面试中').length
    expect(interviewed).toBeGreaterThan(currentInterviewing)
  })

  it('每场面试都关联存在的岗位', () => {
    const appIds = new Set(store.applications.map((app) => app.id))
    expect(store.interviews.length).toBeGreaterThan(0)
    store.interviews.forEach((interview) => {
      expect(appIds.has(interview.applicationId)).toBe(true)
    })
  })

  it('已投递及之后的状态都有 appliedAt', () => {
    const afterApplied = store.applications.filter((app) =>
      ['已投递', '笔试', '面试中', 'Offer', '已接受', '已拒绝'].includes(app.status),
    )
    afterApplied.forEach((app) => {
      expect(app.appliedAt).not.toBeNull()
    })
  })
})
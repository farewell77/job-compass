import { describe, expect, it } from 'vitest'
import { computeChannelEfficiency, computeFunnelData, computeStatusDistribution } from '@/server/analytics'
import { APP_STATUS } from '@/lib/status'

interface FactoryOptions {
  total: number
  writtenRatio: number
  interviewedRatio: number
  offerRatio: number
}

function buildApplications(options: FactoryOptions) {
  const { total, writtenRatio, interviewedRatio, offerRatio } = options
  return Array.from({ length: total }, (_, index) => {
    const history: { status: string; time: string; note: string }[] = [
      { status: '待投递', time: '2026-09-01T00:00:00.000Z', note: '创建岗位' },
    ]

    if (index < Math.floor(total * writtenRatio)) {
      history.push({ status: '已投递', time: '2026-09-02T00:00:00.000Z', note: '' })
      history.push({ status: '笔试', time: '2026-09-03T00:00:00.000Z', note: '' })
    } else {
      history.push({ status: '已投递', time: '2026-09-02T00:00:00.000Z', note: '' })
    }

    if (index < Math.floor(total * interviewedRatio)) {
      if (!history.some((item) => item.status === '笔试')) {
        history.push({ status: '笔试', time: '2026-09-03T00:00:00.000Z', note: '' })
      }
      history.push({ status: '面试中', time: '2026-09-04T00:00:00.000Z', note: '' })
    }

    if (index < Math.floor(total * offerRatio)) {
      history.push({ status: 'Offer', time: '2026-09-05T00:00:00.000Z', note: '' })
    }

    const last = history[history.length - 1]
    const currentStatus = last?.status ?? '待投递'

    return {
      id: `app_${index}`,
      channel: ['BOSS直聘', '官网', '内推', '牛客', '其他'][index % 5] ?? '其他',
      status: currentStatus,
      statusHistory: JSON.stringify(history),
    }
  })
}

describe('后端漏斗统计（纯函数）', () => {
  const sizes = [60, 83, 120]

  sizes.forEach((total) => {
    it(`规模 ${total}：total 等于数据集规模且漏斗逐级单调不增`, () => {
      const applications = buildApplications({
        total,
        writtenRatio: 0.4,
        interviewedRatio: 0.25,
        offerRatio: 0.05,
      })
      const funnel = computeFunnelData(applications)

      expect(funnel.total).toBe(total)
      expect(funnel.written).toBeGreaterThanOrEqual(funnel.interviewed)
      expect(funnel.interviewed).toBeGreaterThanOrEqual(funnel.offer)
      expect(funnel.total).toBeGreaterThanOrEqual(funnel.written)
    })
  })

  it('漏斗按 history 统计，当前状态回退不影响口径', () => {
    const applications = [
      {
        id: 'app_rejected',
        channel: '官网',
        status: '已拒绝',
        statusHistory: JSON.stringify([
          { status: '已投递', time: '2026-09-01T00:00:00.000Z', note: '' },
          { status: '笔试', time: '2026-09-02T00:00:00.000Z', note: '' },
          { status: '面试中', time: '2026-09-03T00:00:00.000Z', note: '' },
          { status: '已拒绝', time: '2026-09-04T00:00:00.000Z', note: '' },
        ]),
      },
    ]
    const funnel = computeFunnelData(applications)

    expect(funnel.total).toBe(1)
    expect(funnel.written).toBe(1)
    expect(funnel.interviewed).toBe(1)
    expect(funnel.offer).toBe(0)
  })

  it('空数据集不抛错且转化率为 0', () => {
    const funnel = computeFunnelData([])
    expect(funnel.total).toBe(0)
    expect(funnel.conversion.totalToWritten).toBe(0)
    expect(funnel.conversion.writtenToInterviewed).toBe(0)
    expect(funnel.conversion.interviewedToOffer).toBe(0)
  })

  it('状态分布始终覆盖 8 个状态且计数之和等于总数', () => {
    const applications = buildApplications({
      total: 83,
      writtenRatio: 0.4,
      interviewedRatio: 0.2,
      offerRatio: 0.05,
    })
    const distribution = computeStatusDistribution(applications)
    const sum = distribution.reduce((acc, item) => acc + item.count, 0)

    expect(distribution).toHaveLength(APP_STATUS.length)
    expect(distribution.map((item) => item.status)).toEqual([...APP_STATUS])
    expect(sum).toBe(applications.length)
  })

  it('渠道效率：比率在 0-1 之间且面试数不大于投递数', () => {
    const applications = buildApplications({
      total: 100,
      writtenRatio: 0.5,
      interviewedRatio: 0.3,
      offerRatio: 0.1,
    })
    const channels = computeChannelEfficiency(applications)

    expect(channels.length).toBe(5)
    channels.forEach((item) => {
      expect(item.interviewRate).toBeGreaterThanOrEqual(0)
      expect(item.interviewRate).toBeLessThanOrEqual(1)
      expect(item.offerRate).toBeGreaterThanOrEqual(0)
      expect(item.offerRate).toBeLessThanOrEqual(1)
      expect(item.interviewed).toBeLessThanOrEqual(item.total)
      expect(item.offer).toBeLessThanOrEqual(item.interviewed)
    })
  })

  it('跳级面试：跳过的笔试阶段不会让转化率超过 100%', () => {
    const skipHistory = JSON.stringify([
      { status: '待投递', time: '2026-09-01T00:00:00.000Z', note: '' },
      { status: '已投递', time: '2026-09-02T00:00:00.000Z', note: '' },
      { status: '面试中', time: '2026-09-03T00:00:00.000Z', note: '' },
    ])
    const applications = [
      { id: 'app_skip_1', channel: '官网', status: '面试中', statusHistory: skipHistory },
      { id: 'app_skip_2', channel: '官网', status: '面试中', statusHistory: skipHistory },
      {
        id: 'app_written',
        channel: '官网',
        status: '笔试',
        statusHistory: JSON.stringify([
          { status: '待投递', time: '2026-09-01T00:00:00.000Z', note: '' },
          { status: '已投递', time: '2026-09-02T00:00:00.000Z', note: '' },
          { status: '笔试', time: '2026-09-03T00:00:00.000Z', note: '' },
        ]),
      },
    ]
    const funnel = computeFunnelData(applications)

    expect(funnel.written).toBe(1)
    expect(funnel.interviewed).toBe(2)
    expect(funnel.conversion.writtenToInterviewed).toBe(1)
    expect(funnel.conversion.writtenToInterviewed).toBeLessThanOrEqual(1)
    expect(funnel.conversion.interviewedToOffer).toBeLessThanOrEqual(1)
  })
})
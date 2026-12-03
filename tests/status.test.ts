import { describe, expect, it } from 'vitest'
import {
  APP_STATUS,
  TRANSITIONS,
  applyStatusTransition,
  canTransition,
  isAppStatus,
  isTerminal,
  parseHistory,
} from '@/lib/status'
import type { AppStatus, StatusHistoryItem } from '@/lib/status'

describe('状态机', () => {
  it('8 个状态严格一一对应转移表', () => {
    expect(APP_STATUS).toHaveLength(8)
    expect(new Set(APP_STATUS).size).toBe(8)
  })

  it('8 × 8 转移矩阵与合法转移表一致', () => {
    APP_STATUS.forEach((from) => {
      APP_STATUS.forEach((to) => {
        expect(canTransition(from, to)).toBe(TRANSITIONS[from].includes(to))
      })
    })
  })

  it('不存在终态：8 个状态都至少有一条出边', () => {
    APP_STATUS.forEach((status) => {
      expect(isTerminal(status)).toBe(false)
      expect(TRANSITIONS[status].length).toBeGreaterThan(0)
    })
  })

  it('已接受可以取消回到 Offer 或放弃，但不能回退到更早阶段', () => {
    expect(isTerminal('已接受')).toBe(false)
    expect(canTransition('已接受', 'Offer')).toBe(true)
    expect(canTransition('已接受', '已放弃')).toBe(true)
    expect(canTransition('已接受', '面试中')).toBe(false)
    expect(canTransition('已接受', '已投递')).toBe(false)
    expect(canTransition('已接受', '已拒绝')).toBe(false)
  })

  it('已拒绝和已放弃可以回到待投递', () => {
    expect(canTransition('已拒绝', '待投递')).toBe(true)
    expect(canTransition('已放弃', '待投递')).toBe(true)
    APP_STATUS.filter((status) => status !== '已拒绝' && status !== '已放弃').forEach((from) => {
      expect(canTransition(from, '待投递')).toBe(false)
    })
  })

  it('已拒绝可以重新投递或重新开始', () => {
    expect(canTransition('已拒绝', '已投递')).toBe(true)
    expect(canTransition('已拒绝', '待投递')).toBe(true)
    expect(canTransition('已拒绝', '面试中')).toBe(false)
  })

  it('允许跨阶段前进：已投递 → 面试中', () => {
    expect(canTransition('已投递', '面试中')).toBe(true)
  })

  it('isAppStatus 拒绝非法字符串', () => {
    expect(isAppStatus('待投递')).toBe(true)
    expect(isAppStatus('已入职')).toBe(false)
    expect(isAppStatus('')).toBe(false)
  })

  it('parseHistory 对脏数据容错并过滤非法状态', () => {
    expect(parseHistory('not-json')).toEqual([])
    expect(parseHistory('{"a":1}')).toEqual([])

    const parsed = parseHistory(
      JSON.stringify([
        { status: '已投递', time: '2026-11-01T00:00:00.000Z', note: '' },
        { status: '不存在的状态', time: '2026-11-02T00:00:00.000Z', note: '' },
        { status: 'Offer' },
      ]),
    )
    expect(parsed).toHaveLength(2)
    expect(parsed[0]?.status).toBe('已投递')
    expect(parsed[1]?.time).toBe('')
  })
})
describe('时间线截断', () => {
  const base: StatusHistoryItem[] = [
    { status: '待投递', time: '2026-09-01T00:00:00.000Z', note: '创建岗位' },
    { status: '已投递', time: '2026-09-02T00:00:00.000Z', note: '网申' },
    { status: '笔试', time: '2026-09-03T00:00:00.000Z', note: '笔试通过' },
    { status: '面试中', time: '2026-09-04T00:00:00.000Z', note: '面试通过' },
    { status: 'Offer', time: '2026-09-05T00:00:00.000Z', note: '体检政审通过' },
    { status: '已接受', time: '2026-09-06T00:00:00.000Z', note: '' },
  ]

  it('前进到新状态时追加一条', () => {
    const history = base.slice(0, 5)
    const next = applyStatusTransition(history, '已接受', '确认入职', '2026-11-13T10:00:00.000Z')
    expect(next).toHaveLength(6)
    expect(next[5]?.status).toBe('已接受')
    expect(next[5]?.note).toBe('确认入职')
  })

  it('回退到历史状态时截断后续节点并更新时间', () => {
    const next = applyStatusTransition(base, 'Offer', '撤销接受', '2026-11-13T10:00:00.000Z')
    expect(next).toHaveLength(5)
    expect(next.map((item) => item.status)).toEqual(['待投递', '已投递', '笔试', '面试中', 'Offer'])
    expect(next[4]?.time).toBe('2026-11-13T10:00:00.000Z')
    expect(next[4]?.note).toBe('撤销接受')
  })

  it('回退时备注为空保留原备注', () => {
    const next = applyStatusTransition(base, 'Offer', '', '2026-11-13T10:00:00.000Z')
    expect(next[4]?.note).toBe('体检政审通过')
  })

  it('已放弃回到待投递时截断为单条待投递', () => {
    const history: StatusHistoryItem[] = [
      { status: '待投递', time: '2026-09-01T00:00:00.000Z', note: '创建岗位' },
      { status: '已放弃', time: '2026-09-02T00:00:00.000Z', note: '' },
    ]
    const next = applyStatusTransition(history, '待投递', '重新考虑', '2026-11-13T10:00:00.000Z')
    expect(next).toHaveLength(1)
    expect(next[0]?.status).toBe('待投递')
    expect(next[0]?.time).toBe('2026-11-13T10:00:00.000Z')
  })
})
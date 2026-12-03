import { describe, expect, it } from 'vitest'
import { parsePrepPayload, prepPayloadSchema } from '@/lib/validators/prep'
import { longestCommonSubstringLength, normalizeText, parseEmailText } from '@/mocks/match'
import type { Application } from '@/types'

const validPayload = {
  techQuestions: [
    { question: '什么是索引？', category: '数据库', difficulty: '简单', answerGuide: '答题要点' },
  ],
  projectQuestions: [{ question: '介绍项目', context: '项目真实性', answerGuide: '答题要点' }],
  behaviorQuestions: [{ question: '讲一次分歧', starHint: 'STAR', answerGuide: '答题要点' }],
  pitfalls: ['不要背题'],
  prepTip: '提前准备反问',
}

describe('AI 输出校验', () => {
  it('合法三段式 payload 通过校验', () => {
    expect(prepPayloadSchema.safeParse(validPayload).success).toBe(true)
  })

  it('缺少字段时拒绝', () => {
    const { techQuestions, ...rest } = validPayload
    expect(techQuestions).toHaveLength(1)
    expect(prepPayloadSchema.safeParse(rest).success).toBe(false)
  })

  it('难度枚举外的值被拒绝', () => {
    const invalid = {
      ...validPayload,
      techQuestions: [{ question: '什么是索引？', category: '数据库', difficulty: '地狱', answerGuide: '答题要点' }],
    }
    expect(prepPayloadSchema.safeParse(invalid).success).toBe(false)
  })

  it('parsePrepPayload 对坏 JSON 返回 null 而不抛错', () => {
    expect(parsePrepPayload('{oops')).toBeNull()
    expect(parsePrepPayload('null')).toBeNull()
    expect(parsePrepPayload(JSON.stringify(validPayload))?.pitfalls).toHaveLength(1)
  })
})

const applications: Application[] = [
  {
    id: 'app_1',
    userId: 'user_demo',
    companyName: '腾讯科技有限公司',
    jobTitle: '后端开发工程师',
    channel: '官网',
    jdText: null,
    salaryRange: null,
    location: null,
    status: '已投递',
    statusHistory: '[]',
    tags: '',
    note: null,
    appliedAt: null,
    createdAt: '2026-11-01T00:00:00.000Z',
    updatedAt: '2026-11-01T00:00:00.000Z',
  },
]

describe('邮件识别匹配', () => {
  it('公司归一化去掉后缀与空白', () => {
    expect(normalizeText('腾讯科技有限公司')).toBe('腾讯')
    expect(normalizeText('腾讯 科技')).toBe('腾讯')
  })

  it('最长公共子串用于岗位模糊匹配', () => {
    expect(longestCommonSubstringLength('后端开发工程师', '后端开发')).toBeGreaterThanOrEqual(4)
  })

  it('面试邮件识别出公司、岗位与时间', () => {
    const result = parseEmailText(
      '腾讯邀请您参加后端开发工程师一面，时间：2026年11月15日 14:00，形式：线上，会议链接：https://meeting.tencent.com/abc',
      applications,
    )
    expect(result.type).toBe('面试通知')
    expect(result.companyName).toBe('腾讯')
    expect(result.jobTitle).toBe('后端开发工程师')
    expect(result.format).toBe('线上')
    expect(result.scheduledAt).not.toBeNull()
    expect(result.confidence).toBeGreaterThan(0.6)
  })

  it('拒信不产生面试类型判定', () => {
    const result = parseEmailText('很遗憾，您未能通过本次面试，感谢关注。', applications)
    expect(result.type).toBe('拒信')
  })
})
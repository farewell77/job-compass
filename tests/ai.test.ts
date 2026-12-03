import { describe, expect, it } from 'vitest'
import { FALLBACK_PARSE, FALLBACK_PREP } from '@/server/ai/fallback'
import { preprocessEmailText } from '@/server/ai/email-preprocess'
import { aiPrepPayloadSchema } from '@/server/ai/prep-schema'
import {
  PROMPT_VERSION,
  buildGenerateQuestionsMessages,
  buildParseEmailMessages,
} from '@/server/ai/prompts'

describe('AI 出题强校验', () => {
  it('兜底题库满足 5/3/2 与 1/3/1 难度分布', () => {
    const parsed = aiPrepPayloadSchema.safeParse(FALLBACK_PREP)
    expect(parsed.success).toBe(true)
  })

  it('技术题不足 5 道时拒绝', () => {
    const payload = {
      ...FALLBACK_PREP,
      techQuestions: FALLBACK_PREP.techQuestions.slice(0, 1),
    }
    expect(aiPrepPayloadSchema.safeParse(payload).success).toBe(false)
  })

  it('难度分布不是 1/3/1 时拒绝', () => {
    const payload = {
      ...FALLBACK_PREP,
      techQuestions: FALLBACK_PREP.techQuestions.map((item) => ({
        ...item,
        difficulty: '中等' as const,
      })),
    }
    expect(aiPrepPayloadSchema.safeParse(payload).success).toBe(false)
  })

  it('answerGuide 少于 80 字时拒绝', () => {
    const first = FALLBACK_PREP.techQuestions[0]
    expect(first).toBeDefined()
    if (!first) return
    const payload = {
      ...FALLBACK_PREP,
      techQuestions: [{ ...first, answerGuide: '太短' }, ...FALLBACK_PREP.techQuestions.slice(1)],
    }
    expect(aiPrepPayloadSchema.safeParse(payload).success).toBe(false)
  })
})

describe('邮件预处理', () => {
  it('剥离原始邮件引用链', () => {
    const raw = `腾讯邀请您参加后端开发工程师一面，时间 2026年11月15日 14:00。
-----原始邮件-----
此前的投递确认邮件内容引用链`
    const result = preprocessEmailText(raw)
    expect(result.removedQuoted).toBe(true)
    expect(result.text).not.toContain('引用链')
    expect(result.text).toContain('腾讯')
  })

  it('超过 5000 字时截断并标记', () => {
    const result = preprocessEmailText('面'.repeat(6000))
    expect(result.truncated).toBe(true)
    expect(result.text.length).toBe(5000)
  })

  it('普通邮件不被误删', () => {
    const raw = '您好，邀请您参加二面，时间 2026年11月16日 10:30，地点：公司前台。'
    const result = preprocessEmailText(raw)
    expect(result.text).toContain('二面')
    expect(result.removedQuoted).toBe(false)
  })
})

describe('Prompt 契约', () => {
  it('版本号为 p9', () => {
    expect(PROMPT_VERSION).toBe('p9')
  })

  it('邮件 Prompt 含 JSON 字样与 4 类示例', () => {
    const messages = buildParseEmailMessages(
      '腾讯邀请您参加后端开发工程师一面，时间 2026年11月15日 14:00，形式：线上。',
    )
    const text = messages.map((item) => item.content).join('\n')
    expect(text).toContain('JSON')
    expect(text).toContain('示例 1')
    expect(text).toContain('示例 2')
    expect(text).toContain('示例 3')
    expect(text).toContain('示例 4')
  })

  it('出题 Prompt 明确 5/3/2 与难度分布', () => {
    const messages = buildGenerateQuestionsMessages({
      jdText: '负责后端服务开发，要求熟悉 Java、MySQL、Redis。',
      resumeText: '计算机专业，做过校园二手交易平台。',
      companyName: '腾讯',
      jobTitle: '后端开发工程师',
    })
    const text = messages.map((item) => item.content).join('\n')
    expect(text).toContain('5 道技术题')
    expect(text).toContain('3 道项目题')
    expect(text).toContain('2 道行为题')
    expect(text).toContain('1 道简单')
  })

  it('兜底解析结果为无法识别', () => {
    expect(FALLBACK_PARSE.type).toBe('无法识别')
    expect(FALLBACK_PARSE.confidence).toBeLessThan(0.6)
  })
})
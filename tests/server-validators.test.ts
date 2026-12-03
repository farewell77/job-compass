import { describe, expect, it } from 'vitest'
import { createApplicationSchema, updateStatusSchema } from '@/server/validators/application'
import { parseEmailResultSchema } from '@/server/validators/ai'
import { registerSchema } from '@/server/validators/auth'

describe('后端 zod 校验', () => {
  it('注册：邮箱规范化并拒绝短密码', () => {
    const ok = registerSchema.safeParse({ name: '演示用户', email: ' Demo@Example.com ', password: '123456' })
    expect(ok.success).toBe(true)
    if (ok.success) expect(ok.data.email).toBe('demo@example.com')

    expect(registerSchema.safeParse({ name: '林', email: 'bad', password: '123' }).success).toBe(false)
  })

  it('岗位：公司/岗位/渠道必填且长度受限', () => {
    expect(
      createApplicationSchema.safeParse({ companyName: '腾讯', jobTitle: '后端开发', channel: '官网' }).success,
    ).toBe(true)

    expect(createApplicationSchema.safeParse({ companyName: '', jobTitle: '后端', channel: '官网' }).success).toBe(
      false,
    )
    expect(
      createApplicationSchema.safeParse({ companyName: '腾讯', jobTitle: '后端', channel: '官网', jdText: 'x'.repeat(5001) })
        .success,
    ).toBe(false)

    // 前端支持自定义渠道，后端上限放宽到 50，避免正常渠道名被误拒
    expect(
      createApplicationSchema.safeParse({ companyName: '腾讯', jobTitle: '后端', channel: 'x'.repeat(50) }).success,
    ).toBe(true)
    expect(
      createApplicationSchema.safeParse({ companyName: '腾讯', jobTitle: '后端', channel: 'x'.repeat(51) }).success,
    ).toBe(false)

    // 多标签拼接后可能较长，上限放宽到 500
    expect(
      createApplicationSchema.safeParse({
        companyName: '腾讯',
        jobTitle: '后端',
        channel: '官网',
        tags: 'x'.repeat(500),
      }).success,
    ).toBe(true)
  })

  it('状态变更：只接受 8 个中文状态', () => {
    expect(updateStatusSchema.safeParse({ to: '已投递' }).success).toBe(true)
    expect(updateStatusSchema.safeParse({ to: '已入职' }).success).toBe(false)
    expect(updateStatusSchema.safeParse({ to: 'offer' }).success).toBe(false)
    expect(updateStatusSchema.safeParse({ to: '已投递', note: 'x'.repeat(201) }).success).toBe(false)
  })

  it('邮件识别结果：4 类合法样例通过', () => {
    const base = {
      companyName: '腾讯',
      jobTitle: '后端开发工程师',
      round: 1,
      roundLabel: '一面',
      scheduledAt: '2026-11-15T06:00:00.000Z',
      format: '线上',
      location: 'https://meeting.tencent.com/abc',
      confidence: 0.9,
    }
    const types = ['面试通知', '笔试通知', '拒信', 'Offer通知', '无法识别'] as const
    types.forEach((type) => {
      expect(parseEmailResultSchema.safeParse({ ...base, type }).success).toBe(true)
    })
  })

  it('邮件识别结果：脏数据被拒绝', () => {
    const valid = {
      type: '面试通知',
      companyName: null,
      jobTitle: null,
      round: null,
      roundLabel: null,
      scheduledAt: null,
      format: null,
      location: null,
      confidence: 0.5,
    }
    expect(parseEmailResultSchema.safeParse(valid).success).toBe(true)
    expect(parseEmailResultSchema.safeParse({ ...valid, confidence: 1.5 }).success).toBe(false)
    expect(parseEmailResultSchema.safeParse({ ...valid, type: '广告' }).success).toBe(false)
    expect(parseEmailResultSchema.safeParse({ ...valid, round: 4 }).success).toBe(false)

    const { companyName, ...missing } = valid
    expect(companyName).toBeNull()
    expect(parseEmailResultSchema.safeParse(missing).success).toBe(false)
  })
})
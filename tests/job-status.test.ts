import { describe, expect, it } from 'vitest'
import {
  DEFAULT_JOB_STATUS,
  JOB_STATUS_OPTIONS,
  getJobStatus,
  isJobStatusId,
} from '@/lib/job-status'

describe('求职状态选项', () => {
  it('至少包含用户要求的四种状态', () => {
    const labels = JOB_STATUS_OPTIONS.map((option) => option.label)
    expect(labels.some((label) => label.includes('已拿 Offer'))).toBe(true)
    expect(labels.some((label) => label.includes('焦虑躺平中'))).toBe(true)
    expect(labels.some((label) => label.includes('努力投递中'))).toBe(true)
    expect(labels.some((label) => label.includes('准备笔试'))).toBe(true)
  })

  it('id 唯一且非空', () => {
    const ids = JOB_STATUS_OPTIONS.map((option) => option.id)
    expect(new Set(ids).size).toBe(ids.length)
    ids.forEach((id) => expect(id.length).toBeGreaterThan(0))
  })

  it('非法 id 回退到默认状态', () => {
    expect(getJobStatus('not-exist')).toEqual(DEFAULT_JOB_STATUS)
    expect(getJobStatus(null)).toEqual(DEFAULT_JOB_STATUS)
    expect(getJobStatus(undefined)).toEqual(DEFAULT_JOB_STATUS)
  })

  it('合法 id 能取到对应选项', () => {
    expect(getJobStatus('offer').label).toContain('已拿 Offer')
    expect(getJobStatus('resting').label).toContain('焦虑躺平中')
  })

  it('isJobStatusId 只认可已注册的 id', () => {
    expect(isJobStatusId('active')).toBe(true)
    expect(isJobStatusId('offer')).toBe(true)
    expect(isJobStatusId('unknown')).toBe(false)
    expect(isJobStatusId('')).toBe(false)
  })
})
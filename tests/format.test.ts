import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  countdownText,
  formatDate,
  formatDateTime,
  formatMonth,
  formatShortDate,
  monthsAround,
  parseTags,
  percent,
} from '@/lib/format'

describe('日期格式化', () => {
  it('空值统一返回破折号', () => {
    expect(formatDateTime(null)).toBe('—')
    expect(formatDateTime(undefined)).toBe('—')
    expect(formatDateTime('')).toBe('—')
    expect(formatDate(null)).toBe('—')
    expect(formatShortDate(undefined)).toBe('—')
  })

  it('formatDateTime 输出 YYYY-MM-DD HH:mm', () => {
    expect(formatDateTime('2026-11-20T15:30:00')).toBe('2026-11-20 15:30')
  })

  it('formatDate 输出 YYYY-MM-DD', () => {
    expect(formatDate('2026-11-20T15:30:00')).toBe('2026-11-20')
  })

  it('formatShortDate 输出 MM-DD HH:mm', () => {
    expect(formatShortDate('2026-11-20T15:30:00')).toBe('11-20 15:30')
  })

  it('formatMonth 输出中文年月', () => {
    expect(formatMonth('2026-03')).toBe('2026 年 3 月')
    expect(formatMonth('2026-12')).toBe('2026 年 12 月')
  })
})

describe('百分比格式化', () => {
  it('保留一位小数', () => {
    expect(percent(0)).toBe('0.0%')
    expect(percent(0.1234)).toBe('12.3%')
    expect(percent(0.5)).toBe('50.0%')
    expect(percent(1)).toBe('100.0%')
  })
})

describe('标签解析', () => {
  it('去空格并过滤空项', () => {
    expect(parseTags('a, b ,c')).toEqual(['a', 'b', 'c'])
    expect(parseTags(' , , ')).toEqual([])
    expect(parseTags('')).toEqual([])
  })
})

describe('倒计时文案', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-11-14T10:00:00'))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('空值返回暂无安排', () => {
    expect(countdownText(null)).toBe('暂无安排')
    expect(countdownText(undefined)).toBe('暂无安排')
  })

  it('过去时间返回已结束', () => {
    expect(countdownText('2026-11-14T09:00:00')).toBe('已结束')
  })

  it('按天、小时、分钟分级展示', () => {
    expect(countdownText('2026-11-16T12:30:00')).toBe('2 天 2 小时后')
    expect(countdownText('2026-11-14T13:20:00')).toBe('3 小时 20 分钟后')
    expect(countdownText('2026-11-14T10:05:00')).toBe('5 分钟后')
  })

  it('不足一分钟返回即将开始', () => {
    expect(countdownText('2026-11-14T10:00:30')).toBe('即将开始')
  })
})

describe('月份窗口', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-11-14T10:00:00'))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('返回当前月前后共 5 个月', () => {
    expect(monthsAround()).toEqual(['2026-09', '2026-10', '2026-11', '2026-12', '2027-01'])
  })
})
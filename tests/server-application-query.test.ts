import { describe, expect, it } from 'vitest'
import { listApplicationsQuerySchema, parseStatusFilter } from '@/server/validators/application'

describe('B1 多状态筛选解析', () => {
  it('空字符串返回空数组', () => {
    expect(parseStatusFilter('')).toEqual([])
    expect(parseStatusFilter('   ')).toEqual([])
  })

  it('单状态原样返回', () => {
    expect(parseStatusFilter('面试中')).toEqual(['面试中'])
  })

  it('逗号分隔多状态按顺序返回', () => {
    expect(parseStatusFilter('Offer,已接受')).toEqual(['Offer', '已接受'])
    expect(parseStatusFilter('待投递,笔试,面试中')).toEqual(['待投递', '笔试', '面试中'])
  })

  it('容忍空格、空项、重复项和非法状态', () => {
    expect(parseStatusFilter(' Offer , , 已接受 , Offer , 已入职 ')).toEqual(['Offer', '已接受'])
  })

  it('全部非法时返回空数组，不会误过滤成某个状态', () => {
    expect(parseStatusFilter('offer,accepted,已入职')).toEqual([])
  })

  it('query schema 允许逗号多状态且长度足够', () => {
    const parsed = listApplicationsQuerySchema.safeParse({
      status: '待投递,已投递,笔试,面试中,Offer,已接受,已拒绝,已放弃',
      page: '1',
      pageSize: '50',
    })
    expect(parsed.success).toBe(true)
    if (parsed.success) {
      expect(parsed.data.page).toBe(1)
      expect(parsed.data.pageSize).toBe(50)
    }
  })

  it('query schema 拒绝超长 status', () => {
    expect(listApplicationsQuerySchema.safeParse({ status: 'x'.repeat(81) }).success).toBe(false)
  })
})
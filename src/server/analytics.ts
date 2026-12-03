import { APP_STATUS, parseHistory, type AppStatus } from '@/lib/status'

import type { FunnelData } from '@/types'

export interface StatusDistributionItem {
  status: string
  count: number
}

export function computeStatusDistribution(
  applications: { status: string }[],
): StatusDistributionItem[] {
  return APP_STATUS.map((status) => ({
    status,
    count: applications.filter((item) => item.status === status).length,
  }))
}

export function computeFunnelData(
  applications: { statusHistory: string }[],
): FunnelData {
  const total = applications.length
  const reached = (stage: AppStatus): number =>
    applications.filter((item) =>
      parseHistory(item.statusHistory).some((record) => record.status === stage),
    ).length

  const written = reached('笔试')
  const interviewed = reached('面试中')
  const offer = reached('Offer')

  // 允许跳过笔试直接面试，因此阶段间分母取「本阶段及更后阶段」的人数，
  // 保证转化率始终落在 0–1，不会出现 120% 这类口径错误。
  const writtenBase = Math.max(written, interviewed)
  const interviewedBase = Math.max(interviewed, offer)

  return {
    total,
    written,
    interviewed,
    offer,
    conversion: {
      totalToWritten: total === 0 ? 0 : written / total,
      writtenToInterviewed: writtenBase === 0 ? 0 : interviewed / writtenBase,
      interviewedToOffer: interviewedBase === 0 ? 0 : offer / interviewedBase,
    },
  }
}

export interface ChannelEfficiency {
  channel: string
  total: number
  interviewed: number
  offer: number
  interviewRate: number
  offerRate: number
}

export function computeChannelEfficiency(
  applications: { channel: string; statusHistory: string }[],
): ChannelEfficiency[] {
  const channels = Array.from(new Set(applications.map((item) => item.channel)))
  return channels
    .map((channel) => {
      const scoped = applications.filter((item) => item.channel === channel)
      const interviewed = scoped.filter((item) =>
        parseHistory(item.statusHistory).some((record) => record.status === '面试中'),
      ).length
      const offer = scoped.filter((item) =>
        parseHistory(item.statusHistory).some((record) => record.status === 'Offer'),
      ).length
      return {
        channel,
        total: scoped.length,
        interviewed,
        offer,
        interviewRate: scoped.length === 0 ? 0 : interviewed / scoped.length,
        offerRate: scoped.length === 0 ? 0 : offer / scoped.length,
      }
    })
    .sort((a, b) => b.total - a.total)
}

import type { AppStatus } from '@/lib/status'

export type CelebrateTone = 'blue' | 'gold' | 'green' | 'calm'

export interface StatusMessage {
  text: string
  tone: CelebrateTone
  confetti?: boolean
}

export const STATUS_MESSAGES: Record<AppStatus, StatusMessage> = {
  待投递: { text: '蓄势待发，挑好目标就冲吧！', tone: 'blue' },
  已投递: { text: '简历已飞出，静候佳音~', tone: 'blue' },
  笔试: { text: '下笔如有神，拿下这一局！', tone: 'blue' },
  面试中: { text: '锋芒毕露，自信开口！', tone: 'blue' },
  Offer: { text: '功不唐捐，恭喜拿下 Offer！🎉', tone: 'gold', confetti: true },
  已接受: { text: '尘埃落定，祝你前程似锦！✨', tone: 'green', confetti: true },
  已拒绝: { text: '缘分未到，抱抱~', tone: 'calm' },
  已放弃: { text: '放弃也是一种勇气，祝你前路坦荡。', tone: 'calm' },
}

export const TONE_STYLES: Record<
  CelebrateTone,
  { background: string; accent: string; glow: string }
> = {
  blue: {
    background: 'linear-gradient(160deg, #f4f8ff 0%, #e8f1ff 100%)',
    accent: '#2f6be0',
    glow: 'rgba(79, 143, 247, 0.28)',
  },
  gold: {
    background: 'linear-gradient(160deg, #fffaf0 0%, #fff1d6 100%)',
    accent: '#b8791a',
    glow: 'rgba(246, 196, 69, 0.38)',
  },
  green: {
    background: 'linear-gradient(160deg, #f2fcf6 0%, #e3f7ec 100%)',
    accent: '#1f8f5c',
    glow: 'rgba(51, 181, 122, 0.3)',
  },
  calm: {
    background: 'linear-gradient(160deg, #f8fafd 0%, #eef3f9 100%)',
    accent: '#5d708a',
    glow: 'rgba(147, 166, 192, 0.26)',
  },
}
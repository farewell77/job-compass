import { describe, expect, it } from 'vitest'
import { APP_STATUS } from '@/lib/status'
import { STATUS_MESSAGES } from '@/lib/status-messages'

describe('状态变更文案', () => {
  it('每个状态都有非空文案与配色', () => {
    APP_STATUS.forEach((status) => {
      const message = STATUS_MESSAGES[status]
      expect(message).toBeDefined()
      expect(message.text.length).toBeGreaterThan(0)
      expect(['blue', 'gold', 'green', 'calm']).toContain(message.tone)
    })
  })

  it('Offer 与已接受启用彩带', () => {
    expect(STATUS_MESSAGES.Offer.confetti).toBe(true)
    expect(STATUS_MESSAGES.已接受.confetti).toBe(true)
  })

  it('其余状态不启用彩带', () => {
    const plain = APP_STATUS.filter((status) => status !== 'Offer' && status !== '已接受')
    plain.forEach((status) => {
      expect(STATUS_MESSAGES[status].confetti).toBeUndefined()
    })
  })
})
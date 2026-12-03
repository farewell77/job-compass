'use client'

import { useMemo } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { Button, Modal } from 'antd'
import {
  AimOutlined,
  CheckCircleFilled,
  EditOutlined,
  HeartOutlined,
  MessageOutlined,
  SendOutlined,
  SmileOutlined,
  TrophyOutlined,
} from '@ant-design/icons'
import type { AppStatus } from '@/lib/status'
import { STATUS_MESSAGES, TONE_STYLES } from '@/lib/status-messages'

const ICONS: Record<AppStatus, ReactNode> = {
  待投递: <AimOutlined />,
  已投递: <SendOutlined />,
  笔试: <EditOutlined />,
  面试中: <MessageOutlined />,
  Offer: <TrophyOutlined />,
  已接受: <CheckCircleFilled />,
  已拒绝: <HeartOutlined />,
  已放弃: <SmileOutlined />,
}

const CONFETTI_COLORS = ['#f6c445', '#ff9f5b', '#4f9cf0', '#33b57a', '#eb5ea7', '#8b7cf6']

function Confetti() {
  const pieces = useMemo(
    () =>
      Array.from({ length: 44 }, (_, index) => ({
        left: `${(index * 23) % 100}%`,
        delay: `${(index % 11) * 0.07}s`,
        duration: `${1.7 + ((index * 7) % 12) / 10}s`,
        dx: `${(index % 2 === 0 ? 1 : -1) * (12 + ((index * 17) % 70))}px`,
        rot: `${(index * 53) % 720}deg`,
        color: CONFETTI_COLORS[index % CONFETTI_COLORS.length] ?? '#f6c445',
        width: index % 3 === 0 ? 6 : 9,
        height: index % 4 === 0 ? 11 : 15,
        radius: index % 5 === 0 ? '50%' : '2px',
      })),
    [],
  )

  return (
    <div className="confetti-layer" aria-hidden="true">
      {pieces.map((piece, index) => (
        <span
          key={index}
          className="confetti-piece"
          style={
            {
              left: piece.left,
              width: piece.width,
              height: piece.height,
              borderRadius: piece.radius,
              background: piece.color,
              animationDelay: piece.delay,
              animationDuration: piece.duration,
              '--dx': piece.dx,
              '--rot': piece.rot,
            } as CSSProperties
          }
        />
      ))}
    </div>
  )
}

interface StatusCelebrationProps {
  status: AppStatus | null
  onClose: () => void
}

export function StatusCelebration({ status, onClose }: StatusCelebrationProps) {
  if (!status) return null
  const content = STATUS_MESSAGES[status]
  const tone = TONE_STYLES[content.tone]

  return (
    <>
      {content.confetti ? <Confetti /> : null}
      <Modal
        open
        footer={null}
        closable={false}
        centered
        width={380}
        maskClosable
        onCancel={onClose}
        styles={{
          content: {
            padding: 0,
            borderRadius: 22,
            overflow: 'hidden',
            background: tone.background,
            boxShadow: `0 24px 60px ${tone.glow}`,
          },
          body: { padding: '34px 28px 26px' },
        }}
      >
        <div style={{ textAlign: 'center' }}>
          <div
            style={{
              display: 'grid',
              placeItems: 'center',
              width: 64,
              height: 64,
              margin: '0 auto 14px',
              borderRadius: '50%',
              background: '#ffffff',
              color: tone.accent,
              fontSize: 28,
              boxShadow: `0 10px 26px ${tone.glow}`,
            }}
          >
            {ICONS[status]}
          </div>
          <div style={{ fontSize: 12, letterSpacing: 2, color: '#98a6bd' }}>已变更为</div>
          <div style={{ marginTop: 4, fontSize: 20, fontWeight: 700, color: tone.accent }}>
            {status}
          </div>
          <div style={{ marginTop: 12, fontSize: 15, lineHeight: 1.8, color: '#42536f' }}>
            {content.text}
          </div>
          <Button
            type="primary"
            block
            onClick={onClose}
            style={{
              marginTop: 22,
              height: 40,
              borderRadius: 12,
              background: tone.accent,
              borderColor: tone.accent,
            }}
          >
            继续
          </Button>
        </div>
      </Modal>
    </>
  )
}
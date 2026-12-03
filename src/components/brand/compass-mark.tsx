'use client'

import { useId } from 'react'

interface CompassMarkProps {
  size?: number
  variant?: 'on-light' | 'on-dark' | 'gold'
  animated?: boolean
}

const CENTER = 32

function polar(radius: number, degree: number): string {
  const rad = (degree * Math.PI) / 180
  const x = CENTER + radius * Math.cos(rad)
  const y = CENTER + radius * Math.sin(rad)
  return `${x.toFixed(2)},${y.toFixed(2)}`
}

const SPIKES = Array.from({ length: 8 }, (_, index) => {
  const angle = -90 + index * 45
  const isLong = index % 2 === 0
  const radius = isLong ? 24 : 15.5
  return {
    key: index,
    isLong,
    points: [polar(radius, angle), polar(7.8, angle - 26), polar(7.8, angle + 26)].join(' '),
  }
})

const TICKS = Array.from({ length: 60 }, (_, index) => ({
  angle: index * 6,
  major: index % 5 === 0,
}))

const PALETTES = {
  'on-light': {
    long: '#1d4ed8',
    short: '#60a5fa',
    ring: '#2b5c9e',
    tick: 'rgba(43, 92, 158, 0.42)',
    inner: 'rgba(43, 92, 158, 0.22)',
    hub: '#1d4ed8',
    core: '#ffffff',
  },
  'on-dark': {
    long: '#93c5fd',
    short: '#60a5fa',
    ring: 'rgba(255, 255, 255, 0.55)',
    tick: 'rgba(255, 255, 255, 0.4)',
    inner: 'rgba(255, 255, 255, 0.2)',
    hub: '#60a5fa',
    core: '#0a1730',
  },
  gold: {
    long: '#d9a441',
    short: '#f7dc9b',
    ring: '#b8872f',
    tick: 'rgba(184, 135, 47, 0.55)',
    inner: 'rgba(184, 135, 47, 0.3)',
    hub: '#b8872f',
    core: '#fff6dd',
  },
} as const

export function CompassMark({ size = 40, variant = 'on-light', animated = false }: CompassMarkProps) {
  const palette = PALETTES[variant]
  const uid = useId().replace(/:/g, '')
  const goldId = `compass-gold-${uid}`
  const longFill = variant === 'gold' ? `url(#${goldId})` : palette.long

  return (
    <svg
      className={`compass-mark compass-mark--${variant}${animated ? ' compass-mark--animated' : ''}`}
      viewBox="0 0 64 64"
      width={size}
      height={size}
      role="img"
      aria-label="求职罗盘"
    >
      <defs>
        <linearGradient id={goldId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffeeb8" />
          <stop offset="50%" stopColor="#e0b25c" />
          <stop offset="100%" stopColor="#a9762a" />
        </linearGradient>
      </defs>

      <circle cx="32" cy="32" r="29" fill="none" stroke={palette.ring} strokeWidth="1.6" />
      <circle cx="32" cy="32" r="25.5" fill="none" stroke={palette.inner} strokeWidth="0.6" />

      <g stroke={palette.tick}>
        {TICKS.map((tick) => (
          <line
            key={tick.angle}
            x1="32"
            y1="3.4"
            x2="32"
            y2={tick.major ? '7.8' : '5.8'}
            strokeWidth={tick.major ? 1.2 : 0.7}
            transform={`rotate(${tick.angle} 32 32)`}
          />
        ))}
      </g>

      <g className="compass-mark__star">
        {SPIKES.map((spike) => (
          <polygon
            key={spike.key}
            points={spike.points}
            fill={spike.isLong ? longFill : palette.short}
          />
        ))}
      </g>

      <circle cx="32" cy="32" r="7.8" fill={palette.hub} />
      <circle cx="32" cy="32" r="2.4" fill={palette.core} />
    </svg>
  )
}
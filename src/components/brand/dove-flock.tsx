interface DoveSpec {
  left: string
  bottom: string
  size: number
  rotate: number
  delay: number
  opacity: number
  blur: number
}

const DOVES: DoveSpec[] = [
  { left: '2%', bottom: '14%', size: 134, rotate: -14, delay: 0, opacity: 0.95, blur: 0 },
  { left: '15%', bottom: '29%', size: 106, rotate: -10, delay: 0.7, opacity: 0.82, blur: 0.3 },
  { left: '30%', bottom: '42%', size: 80, rotate: -5, delay: 1.4, opacity: 0.68, blur: 0.8 },
  { left: '45%', bottom: '54%', size: 58, rotate: 1, delay: 2.1, opacity: 0.55, blur: 1.4 },
  { left: '59%', bottom: '63%', size: 42, rotate: 7, delay: 2.8, opacity: 0.4, blur: 2.2 },
  { left: '96%', bottom: '14%', size: 94, rotate: 12, delay: 1.1, opacity: 0.72, blur: 0.3 },
  { left: '108%', bottom: '38%', size: 66, rotate: 18, delay: 2.4, opacity: 0.5, blur: 1.3 },
]

export function DoveFlock() {
  return (
    <div className="dove-flock" aria-hidden>
      {DOVES.map((dove, index) => (
        <div
          key={index}
          className="dove"
          style={{
            left: dove.left,
            bottom: dove.bottom,
            width: dove.size,
            transform: `rotate(${dove.rotate}deg)`,
          }}
        >
          <div
            className="dove__float"
            style={{
              animationDelay: `${dove.delay}s`,
              opacity: dove.opacity,
              filter: dove.blur > 0 ? `blur(${dove.blur}px)` : undefined,
            }}
          >
            <svg viewBox="0 0 48 48" width="100%" height="100%">
              <path
                d="M7 30C15 27 21 21 25 11C28 19 27 26 22 31C30 30 38 25 44 17C43 28 36 36 26 39L32 45L22 41C15 42 10 39 7 34Z"
                fill="currentColor"
                stroke="rgba(43, 92, 158, 0.16)"
                strokeWidth="0.8"
              />
            </svg>
          </div>
        </div>
      ))}
    </div>
  )
}
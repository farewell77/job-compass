const DOVE_PATH =
  'M7 30C15 27 21 21 25 11C28 19 27 26 22 31C30 30 38 25 44 17C43 28 36 36 26 39L32 45L22 41C15 42 10 39 7 34Z'

export function AuthGarnish() {
  return (
    <div className="auth-garnish" aria-hidden>
      <svg className="auth-garnish__branch" viewBox="0 0 160 80" fill="none">
        <path
          d="M8 70C40 62 78 44 106 12"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <ellipse cx="24" cy="63" rx="10" ry="4" transform="rotate(-28 24 63)" fill="currentColor" opacity="0.65" />
        <ellipse cx="42" cy="56" rx="9" ry="3.6" transform="rotate(24 42 56)" fill="currentColor" opacity="0.5" />
        <ellipse cx="58" cy="46" rx="9" ry="3.6" transform="rotate(-30 58 46)" fill="currentColor" opacity="0.65" />
        <ellipse cx="74" cy="38" rx="8" ry="3.2" transform="rotate(22 74 38)" fill="currentColor" opacity="0.5" />
        <ellipse cx="88" cy="28" rx="8" ry="3.2" transform="rotate(-32 88 28)" fill="currentColor" opacity="0.65" />
        <ellipse cx="102" cy="18" rx="7" ry="2.8" transform="rotate(20 102 18)" fill="currentColor" opacity="0.5" />
      </svg>

      <svg className="auth-garnish__dove auth-garnish__dove--a" viewBox="0 0 48 48">
        <path d={DOVE_PATH} fill="currentColor" />
      </svg>
      <svg className="auth-garnish__dove auth-garnish__dove--b" viewBox="0 0 48 48">
        <path d={DOVE_PATH} fill="currentColor" />
      </svg>
    </div>
  )
}
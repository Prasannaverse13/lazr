export type Mood = 'idle' | 'thinking' | 'working' | 'waiting' | 'done'

/**
 * One face for every bot: same round body, expressive eyes, a small
 * accessory per role. The eyes carry the state, so there are no typing dots.
 */
export function Avatar({ color, mood = 'idle', role, size = 36, title }: { color: string; mood?: Mood; role?: string; size?: number; title?: string }) {
  return (
    <span className={`av av-${mood}`} style={{ width: size, height: size, ['--c' as string]: color }} title={title} role="img" aria-label={title ? `${title}, ${mood}` : mood}>
      <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden>
        <circle cx="20" cy="21" r="17" fill={color} />
        <circle cx="20" cy="21" r="17" fill="url(#av-shine)" />
        {role === 'chief' && <path d="M9 11 L11 3 L16 8 L20 2 L24 8 L29 3 L31 11 Z" fill="#fde68a" stroke="#15122b" strokeWidth="1.2" strokeLinejoin="round" />}
        {role === 'digger' && <path d="M8 11 Q20 1 32 11 L32 13 L8 13 Z" fill="#fde68a" stroke="#15122b" strokeWidth="1.2" />}
        {role === 'keeper' && (
          <g fill="none" stroke="#15122b" strokeWidth="1.6">
            <circle cx="14" cy="20" r="5.2" />
            <circle cx="26" cy="20" r="5.2" />
            <path d="M19.2 20 H20.8" />
          </g>
        )}
        {role === 'seer' && <path d="M20 2 L22 7 L27 7 L23 10 L24.5 15 L20 12 L15.5 15 L17 10 L13 7 L18 7 Z" fill="#fef3c7" />}
        {role === 'warden' && <path d="M12 6 H28 L26 12 H14 Z" fill="#0f766e" stroke="#15122b" strokeWidth="1.2" />}
        {role === 'scribe' && <path d="M29 4 L34 9 L25 18 L21 19 L22 15 Z" fill="#fef3c7" stroke="#15122b" strokeWidth="1.1" />}
        <g className="av-eyes">
          {mood === 'done' ? (
            <g fill="none" stroke="#15122b" strokeWidth="2.2" strokeLinecap="round">
              <path d="M11 21 Q14 17 17 21" />
              <path d="M23 21 Q26 17 29 21" />
            </g>
          ) : (
            <>
              <ellipse className="av-eye" cx="14" cy="20" rx="3.6" ry="4.4" fill="#fff" />
              <ellipse className="av-eye" cx="26" cy="20" rx="3.6" ry="4.4" fill="#fff" />
              <g className="av-pupils">
                <circle cx="14.6" cy="20.6" r="2" fill="#15122b" />
                <circle cx="26.6" cy="20.6" r="2" fill="#15122b" />
              </g>
            </>
          )}
        </g>
        <defs>
          <radialGradient id="av-shine" cx="0.35" cy="0.3" r="0.8">
            <stop offset="0" stopColor="#fff" stopOpacity="0.35" />
            <stop offset="0.6" stopColor="#fff" stopOpacity="0" />
          </radialGradient>
        </defs>
      </svg>
    </span>
  )
}

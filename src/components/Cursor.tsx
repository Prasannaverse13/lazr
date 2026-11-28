export function Cursor({ name, color, x, y, active, compact, flip }: { name: string; color: string; x: number; y: number; active: boolean; compact?: boolean; flip?: boolean }) {
  return (
    <div className={`cursor ${active ? 'active' : 'idle'} ${compact ? 'compact' : ''} ${flip ? 'flip' : ''}`} style={{ transform: `translate(${x}px, ${y - 4}px)` }}>
      <svg width="16" height="20" viewBox="0 0 16 20" aria-hidden>
        <path d="M1 1 L1 16 L5 12 L8 19 L11 18 L8 11 L14 11 Z" fill={color} stroke="#fff" strokeWidth="1.4" strokeLinejoin="round" />
      </svg>
      <span className="cursor-name" style={{ background: color }}>
        {name}
      </span>
    </div>
  )
}

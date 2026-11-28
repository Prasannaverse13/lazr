import { useEffect, useRef, useState } from 'react'

// One orchestrated moment: the headline starts life as green screen COBOL,
// the crew flies in and rewrites it, then "New life." rises from below the line.

const CREW = [
  { name: 'Digger', color: '#F97316', from: [-40, -70], work: [6, 18], rest: [-8, 6] },
  { name: 'Scribe', color: '#8B5CF6', from: [140, -50], work: [38, 30], rest: [101, 10] },
  { name: 'Keeper', color: '#EC4899', from: [150, 150], work: [70, 20], rest: [98, 88] },
  { name: 'Seer', color: '#0EA5E9', from: [-50, 150], work: [22, 78], rest: [-7, 70] },
  { name: 'Warden', color: '#10B981', from: [50, -120], work: [64, 84], rest: [103, 50] },
]

const LINE1 = 'Old code.'
const LINE2 = 'New life.'
const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789*-.'

type Phase = 'old' | 'arrive' | 'rewrite' | 'rise' | 'rest'

export function HeroTitle() {
  const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const [phase, setPhase] = useState<Phase>(reduced ? 'rest' : 'old')
  const [chars, setChars] = useState<string[]>(() => (reduced ? LINE1.split('') : LINE1.toUpperCase().split('')))
  const [fresh, setFresh] = useState<boolean[]>(() => LINE1.split('').map(() => !!reduced))
  const [run, setRun] = useState(0)
  const timers = useRef<number[]>([])

  useEffect(() => {
    if (reduced) return
    const at = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms))
    setPhase('old')
    setChars(LINE1.toUpperCase().split(''))
    setFresh(LINE1.split('').map(() => false))

    at(500, () => setPhase('arrive'))
    at(1300, () => setPhase('rewrite'))
    // each letter scrambles for a moment, then lands in its new form
    LINE1.split('').forEach((final, i) => {
      const start = 1300 + i * 70
      for (let k = 0; k < 5; k++) {
        at(start + k * 45, () =>
          setChars((c) => {
            const n = [...c]
            n[i] = final === ' ' ? ' ' : GLYPHS[Math.floor(Math.random() * GLYPHS.length)]
            return n
          }),
        )
      }
      at(start + 5 * 45, () => {
        setChars((c) => {
          const n = [...c]
          n[i] = final
          return n
        })
        setFresh((f) => {
          const n = [...f]
          n[i] = true
          return n
        })
      })
    })
    at(2300, () => setPhase('rise'))
    at(3300, () => setPhase('rest'))
    const list = timers.current
    return () => {
      list.forEach(clearTimeout)
      timers.current = []
    }
  }, [run, reduced])

  const where = (c: (typeof CREW)[number]) => (phase === 'old' ? c.from : phase === 'arrive' || phase === 'rewrite' ? c.work : phase === 'rise' ? [c.work[0], Math.min(96, c.work[1] + 45)] : c.rest)
  const risen = phase === 'rise' || phase === 'rest'

  return (
    <h1 className={`hero-title phase-${phase}`} aria-label={`${LINE1} ${LINE2}`}>
      <button className="hero-replay" onClick={() => setRun((r) => r + 1)} aria-label="Replay the headline" tabIndex={reduced ? -1 : 0} />
      <span className="ht-line ht-old" aria-hidden>
        <span className="ht-sizer">{LINE1}</span>
        <span className="ht-live">
        {chars.map((ch, i) => (
          <span key={i} className={`ht-ch ${fresh[i] ? 'new' : 'mono'}`}>
            {ch === ' ' ? ' ' : ch}
          </span>
        ))}
        {phase === 'old' && <span className="ht-block" />}
        </span>
      </span>
      <span className="ht-line ht-mask" aria-hidden>
        {LINE2.split('').map((ch, i) => (
          <span key={i} className={`ht-ch rise ${risen ? 'up' : ''}`} style={{ transitionDelay: `${i * 45}ms` }}>
            {ch === ' ' ? ' ' : ch}
          </span>
        ))}
      </span>
      {!reduced &&
        CREW.map((c, i) => {
          const [x, y] = where(c)
          return (
            <span key={c.name} className="ht-cursor" style={{ left: `${x}%`, top: `${y}%`, transitionDelay: phase === 'arrive' ? `${i * 90}ms` : '0ms' }} aria-hidden>
              <svg width="18" height="22" viewBox="0 0 16 20">
                <path d="M1 1 L1 16 L5 12 L8 19 L11 18 L8 11 L14 11 Z" fill={c.color} stroke="#fff" strokeWidth="1.4" strokeLinejoin="round" />
              </svg>
              <span className="ht-tag" style={{ background: c.color }}>
                {c.name}
              </span>
            </span>
          )
        })}
    </h1>
  )
}

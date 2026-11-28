import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { parse, ParseError, type Program } from '../engine/cobol'
import { build, type Generated } from '../engine/generator'
import { verify, type Verdict } from '../engine/equivalence'
import { makePlan, type Plan, type Step } from '../engine/plan'
import { SAMPLES } from '../engine/samples'
import { Cursor } from './Cursor'
import { ControlBar } from './ControlBar'
import { Tour, TOUR_STEPS } from './Tour'
import { blip } from './sound'

export interface Compiled {
  prog: Program
  gen: Generated
  plan: Plan
}

export type Built = { ok: true; c: Compiled } | { ok: false; error: string; line?: number }

export function compile(src: string): Built {
  try {
    const prog = parse(src)
    const gen = build(prog)
    return { ok: true, c: { prog, gen, plan: makePlan(prog, gen.ts, gen.fnName) } }
  } catch (e) {
    if (e instanceof ParseError) return { ok: false, error: e.message, line: e.line }
    return { ok: false, error: String((e as Error).message ?? e) }
  }
}

const progressOf = (s: Step | undefined, t: number) => (!s ? 0 : t <= s.start ? 0 : t >= s.start + s.dur ? 1 : (t - s.start) / s.dur)

interface StageProps {
  source: string
  fileName: string
  embedded?: boolean
  autoStart?: boolean
  variant?: 'full' | 'preview'
  onFinish?: (v: Verdict) => void
  onProof?: () => void
  onProgress?: (t: number) => void
  onTakeover?: () => void
}

/** Landing page hero: a looping, compact crew run on PAYROLL. */
export function Workspace({ embedded = false }: { embedded?: boolean }) {
  return <Stage source={SAMPLES[0].source} fileName={SAMPLES[0].file} embedded={embedded} autoStart />
}

export function Stage({ source, fileName, embedded = false, autoStart = false, variant = 'full', onFinish, onProof, onProgress, onTakeover }: StageProps) {
  const built = useMemo(() => compile(source), [source])
  const [t, setT] = useState(0)
  const [playing, setPlaying] = useState(autoStart)
  const [speed, setSpeed] = useState(embedded ? 2 : 1)
  const [sound, setSound] = useState(false)
  const [verdict, setVerdict] = useState<Verdict | null>(null)
  const [tour, setTour] = useState(-1)
  const [modernTab, setModernTab] = useState<'code' | 'test'>('code')

  const plan = built.ok ? built.c.plan : null
  const total = plan?.total ?? 1
  const done = t >= total

  // clock
  const last = useRef<number | null>(null)
  useEffect(() => {
    if (!playing) {
      last.current = null
      return
    }
    let raf = 0
    const tick = (now: number) => {
      if (last.current !== null) {
        const dt = Math.min(64, now - last.current) * speed
        setT((x) => {
          const nx = x + dt
          if (nx >= total) return embedded ? (nx > total + 2500 ? 0 : nx) : total
          return nx
        })
      }
      last.current = now
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [playing, speed, total, embedded])

  useEffect(() => {
    if (done && !embedded) setPlaying(false)
  }, [done, embedded])

  // report the clock to the chat a few times a second
  const lastReport = useRef(-1)
  useEffect(() => {
    if (!onProgress) return
    if (Math.abs(t - lastReport.current) > 180 || t === 0 || t >= total) {
      lastReport.current = t
      onProgress(t)
    }
  }, [t, total, onProgress])

  // Warden runs the real property test when its run step ends
  const runStep = plan?.steps.find((s) => s.kind === 'run')
  const runDone = runStep ? t >= runStep.start + runStep.dur : false
  const reported = useRef(false)
  useEffect(() => {
    if (runDone && !verdict && built.ok) {
      const v = verify(built.c.prog, built.c.gen.js, 300)
      setVerdict(v)
      if (!reported.current) {
        reported.current = true
        onFinish?.(v)
      }
    }
    if (!runDone && verdict && embedded) setVerdict(null)
  }, [runDone, verdict, built, embedded, onFinish])

  const index = useMemo(() => {
    const m = new Map<string, Step>()
    for (const s of plan?.steps ?? []) {
      const k = `${s.panel}:${s.line}:${s.kind}`
      if (!m.has(k)) m.set(k, s)
    }
    return m
  }, [plan])
  const step = (panel: string, line: number, kind: string) => index.get(`${panel}:${line}:${kind}`)

  const current = useMemo(() => {
    const out = new Map<string, Step>()
    for (const s of plan?.steps ?? []) if (s.start <= t) out.set(s.agent, s)
    return out
  }, [plan, t])

  // sound
  const lastBlip = useRef(0)
  useEffect(() => {
    if (!sound || !playing) return
    const writing = [...current.values()].filter((s) => s.kind === 'write' && t - s.start < 40)
    if (writing.length && performance.now() - lastBlip.current > 60) {
      blip(writing.length)
      lastBlip.current = performance.now()
    }
  }, [current, sound, playing, t])

  // keep each scrolling panel on the work, then place cursors
  const wrap = useRef<HTMLDivElement>(null)
  const legacyRef = useRef<HTMLDivElement>(null)
  const modernRef = useRef<HTMLDivElement>(null)
  const lastFollow = useRef(0)
  const [pos, setPos] = useState<Record<string, { x: number; y: number; off: boolean }>>({})
  useLayoutEffect(() => {
    const root = wrap.current
    if (!root || !plan) return

    if (playing && performance.now() - lastFollow.current > 350) {
      lastFollow.current = performance.now()
      const follow = (box: HTMLDivElement | null, sel: string | null) => {
        if (!box || !sel) return
        const el = box.querySelector<HTMLElement>(sel)
        if (!el) return
        const top = el.offsetTop
        const want = top - box.clientHeight * 0.45
        if (top < box.scrollTop + 40 || top > box.scrollTop + box.clientHeight - 60) box.scrollTo({ top: Math.max(0, want), behavior: 'smooth' })
      }
      const dig = current.get('digger')
      follow(legacyRef.current, dig && t <= dig.start + dig.dur ? `[data-line="${dig.line}"]` : null)
      // follow the top most line being typed right now, so the view reads downward
      const writer = [...current.values()].filter((s) => s.kind === (modernTab === 'code' ? 'write' : 'test') && t <= s.start + s.dur).sort((a, b) => a.line - b.line)[0]
      follow(modernRef.current, writer ? `[data-line="${writer.line}"]` : null)
    }

    const base = root.getBoundingClientRect()
    const next: Record<string, { x: number; y: number; off: boolean }> = {}
    for (const a of plan.agents) {
      const s = current.get(a.id)
      let el: Element | null = null
      if (s) {
        if (s.panel === 'tests' && modernTab === 'code') el = root.querySelector('[data-tabhome="test"]')
        else if (s.panel === 'modern' && modernTab === 'test') el = root.querySelector('[data-tabhome="code"]')
        else el = root.querySelector(`[data-panel="${s.panel}"][data-line="${s.line}"] .mark`) ?? root.querySelector(`[data-panel="${s.panel}"][data-line="${s.line}"]`)
      }
      if (!el) el = root.querySelector(`[data-home="${a.id}"]`)
      if (!el) continue
      const r = el.getBoundingClientRect()
      let y = r.top + r.height * 0.55
      let off = false
      const box = el.closest('.scroll')
      if (box) {
        const b = box.getBoundingClientRect()
        if (y < b.top + 4 || y > b.bottom - 4) {
          off = true
          y = Math.min(b.bottom - 10, Math.max(b.top + 10, y))
        }
      }
      next[a.id] = { x: r.left - base.left + root.scrollLeft + 2, y: y - base.top + root.scrollTop, off }
    }
    setPos((p) => (JSON.stringify(p) === JSON.stringify(next) ? p : next))
  })

  const restart = useCallback(() => {
    setT(0)
    setVerdict(null)
    setPlaying(true)
    legacyRef.current?.scrollTo({ top: 0 })
    modernRef.current?.scrollTo({ top: 0 })
  }, [])

  // keyboard
  useEffect(() => {
    if (embedded || variant === 'preview') return
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName
      if (tag === 'TEXTAREA' || tag === 'INPUT' || tag === 'BUTTON') return
      if (e.key === ' ') {
        e.preventDefault()
        if (done) restart()
        else setPlaying((p) => !p)
      }
      if (e.key === 'r' || e.key === 'R') restart()
      if (e.key === '1') setSpeed(1)
      if (e.key === '2') setSpeed(2)
      if (e.key === '4') setSpeed(4)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [embedded, done, restart, variant])

  if (!built.ok) return <div className="parse-err">{built.error}</div>

  const { prog, gen } = built.c
  const modern = gen.ts
  // drop the shared COBOL margin so lines fit without wrapping
  const indent = Math.min(...prog.lines.filter((l) => l.trim()).map((l) => l.length - l.trimStart().length))
  const shown = prog.lines.map((l) => l.slice(Math.min(indent, l.length - l.trimStart().length)))
  const writtenLines = plan!.steps.filter((s) => s.kind === 'write' && t >= s.start + s.dur).length
  const status = (id: string) => {
    const s = current.get(id)
    if (!s) return 'waiting for work'
    if (t > s.start + s.dur + 300) return s.kind === 'run' ? (verdict?.passed ? 'proved it' : 'found a mismatch') : 'idle'
    return s.say
  }
  const events = plan!.events.filter((e) => e.at <= t).slice(-7).reverse()
  const agentOf = (id: string) => plan!.agents.find((a) => a.id === id)!

  const legacyPanel = (
    <section className="panel legacy" data-tour="legacy">
      <header>
        <span className="tag old">COBOL</span>
        <span className="pname">{fileName}</span>
      </header>
      <div className="scroll" ref={legacyRef}>
        <pre className="code">
          {shown.map((text, i) => {
            const ln = i + 1
            const s = step('legacy', ln, 'scan')
            const p = progressOf(s, t)
            const cut = Math.round(text.length * p)
            return (
              <div key={i} className={`ln ${p >= 1 ? 'read' : ''} ${s && p > 0 && p < 1 ? 'scanning' : ''}`} data-panel="legacy" data-line={ln}>
                <span className="gut">{ln}</span>
                <span className="txt">
                  {text.slice(0, cut)}
                  <span className="mark" />
                  {text.slice(cut)}
                </span>
              </div>
            )
          })}
        </pre>
      </div>
    </section>
  )

  const modernPanel = (
    <section className="panel modern" data-tour="modern">
      <header>
        <span className="tag new">TypeScript</span>
        <button className={`ptab ${modernTab === 'code' ? 'on' : ''}`} data-tabhome="code" onClick={() => setModernTab('code')}>
          {gen.fileName}
        </button>
        <button className={`ptab ${modernTab === 'test' ? 'on' : ''}`} data-tabhome="test" onClick={() => setModernTab('test')}>
          {gen.fnName}.test.ts
        </button>
      </header>
      <div className="scroll" ref={modernRef}>
        <pre className="code">
          {(modernTab === 'code' ? modern.map((l) => l.text) : plan!.tests).map((text, i) => {
            const ln = i + 1
            const panel = modernTab === 'code' ? 'modern' : 'tests'
            const s = step(panel, ln, panel === 'modern' ? 'write' : 'test')
            const p = progressOf(s, t)
            const rv = panel === 'modern' ? step('modern', ln, 'review') : undefined
            const rp = progressOf(rv, t)
            return (
              <div key={i} className={`ln ${p >= 1 ? 'done' : p > 0 ? 'typing' : 'empty'} ${rp > 0 && rp < 1 ? 'reviewing' : ''}`} data-panel={panel} data-line={ln}>
                <span className="gut">{rp >= 1 ? <span className="ok">✓</span> : ln}</span>
                <span className="txt">
                  <Highlight text={text.slice(0, Math.round(text.length * p))} />
                  <span className="mark" />
                </span>
              </div>
            )
          })}
        </pre>
      </div>
    </section>
  )

  const cursors = plan!.agents.map((a) => {
    const p = pos[a.id]
    if (!p) return null
    const s = current.get(a.id)
    const busy = s ? t <= s.start + s.dur + 200 : false
    return <Cursor key={a.id} name={a.name} color={a.color} x={p.x} y={p.y} active={busy && !p.off} compact={embedded} flip={p.x > (wrap.current?.clientWidth ?? 9999) - 110} />
  })

  if (variant === 'preview')
    return (
      <div className="stage-preview">
        <div className="pv-bar">
          <button className="pv-btn" onClick={() => (done ? restart() : setPlaying((p) => !p))} aria-label={playing ? 'Pause' : 'Play'}>
            {playing ? '❚❚' : done ? '↺' : '▶'}
          </button>
          <div className="pv-track">
            <span style={{ width: `${Math.min(100, (t / total) * 100)}%` }} />
          </div>
          <button className="pv-btn" onClick={() => setSpeed((s) => (s === 1 ? 2 : s === 2 ? 4 : 1))}>
            {speed}x
          </button>
          <span className="pv-count">
            {writtenLines}/{plan!.modernCount}
          </span>
          {onTakeover && (
            <button className="pv-btn wide" onClick={onTakeover}>
              Full screen
            </button>
          )}
        </div>
        <div className="pv-grid" ref={wrap}>
          {legacyPanel}
          {modernPanel}
          {cursors}
        </div>
      </div>
    )

  if (embedded)
    return (
      <div className="ws ws-embedded">
        <div className="ws-grid" ref={wrap}>
          {legacyPanel}
          {modernPanel}
          {cursors}
        </div>
      </div>
    )

  return (
    <div className="stage">
      {onTakeover && (
        <button className="btn ghost small stage-exit" onClick={onTakeover}>
          Back to chat <kbd>Esc</kbd>
        </button>
      )}
      <div className="stage-grid" ref={wrap}>
        {legacyPanel}
        {modernPanel}
        <aside className="rail">
          <section className="panel crew-panel" data-tour="crew">
            <header>
              <span className="tag plain">Crew</span>
              <span className="pname">{plan!.agents.length} agents</span>
            </header>
            <ul className="crew-list">
              {plan!.agents.map((a) => (
                <li key={a.id}>
                  <span className="crew-dot" style={{ background: a.color }} data-home={a.id} />
                  <b>{a.name}</b>
                  <small>{status(a.id)}</small>
                </li>
              ))}
            </ul>
          </section>

          {done && verdict ? (
            <section className={`panel done-card ${verdict.passed ? 'pass' : 'fail'}`} data-panel="proof" data-line={1}>
              <b>{verdict.passed ? 'Proven equal' : 'Mismatch found'}</b>
              <p>
                {verdict.passed ? `Warden ran ${verdict.runs} random inputs. Both programs printed the same lines every time.` : 'Warden found an input where the two programs disagree.'}
                <span className="mark" />
              </p>
              <div className="done-row">
                <button className="btn dark small" onClick={onProof}>
                  Open the proof
                </button>
                <button className="btn ghost small" onClick={restart}>
                  Watch again
                </button>
              </div>
            </section>
          ) : (
            <section className="panel feed" data-tour="feed">
              <header>
                <span className="tag plain">Activity</span>
              </header>
              <ol className="feed-list">
                {events.length === 0 && <li className="muted">Press play and the crew gets to work.</li>}
                {events.map((e) => {
                  const a = agentOf(e.agent)
                  return (
                    <li key={`${e.agent}-${e.at}-${e.text}`}>
                      <span className="feed-dot" style={{ background: a.color }} />
                      <span>
                        <b>{a.name}</b> {e.text}
                      </span>
                    </li>
                  )
                })}
              </ol>
              <div data-panel="proof" data-line={1} className="feed-proof">
                {runStep && t >= runStep.start ? 'Warden is comparing both programs' : ''}
                <span className="mark" />
              </div>
            </section>
          )}

          <section className="panel notes" data-tour="notes">
            <header>
              <span className="tag seer">Seer notes</span>
            </header>
            <div className="notes-list">
              {plan!.notes.map((n, i) => {
                const p = progressOf(step('notes', i + 1, 'note'), t)
                if (p <= 0) return <div key={n.para} className="note ghost" data-panel="notes" data-line={i + 1} />
                return (
                  <div key={n.para} className="note" data-panel="notes" data-line={i + 1}>
                    <b>{n.para}</b>
                    <span>
                      {n.text.slice(0, Math.round(n.text.length * p))}
                      <span className="mark" />
                    </span>
                  </div>
                )
              })}
            </div>
          </section>
        </aside>
        {cursors}
      </div>

      <ControlBar
        agents={plan!.agents}
        written={writtenLines}
        totalLines={plan!.modernCount}
        progress={Math.min(1, t / total)}
        playing={playing}
        speed={speed}
        sound={sound}
        onPlay={() => (done ? restart() : setPlaying((p) => !p))}
        onSpeed={() => setSpeed((s) => (s === 1 ? 2 : s === 2 ? 4 : 1))}
        onSound={() => setSound((s) => !s)}
        onTour={() => setTour(0)}
        onSeek={(f) => {
          setT(f * total)
          if (f * total < (runStep?.start ?? 0)) setVerdict(null)
        }}
      />
      {tour >= 0 && <Tour index={tour} onNext={() => setTour((i) => (i + 1 < TOUR_STEPS.length ? i + 1 : -1))} onClose={() => setTour(-1)} />}
    </div>
  )
}

export function Highlight({ text }: { text: string }) {
  const ci = text.indexOf('//')
  const code = ci >= 0 ? text.slice(0, ci) : text
  const comment = ci >= 0 ? text.slice(ci) : ''
  const parts: (string | { k: string; v: string })[] = []
  const re = /("[^"]*"?|'[^']*'?)|\b(import|from|export|const|let|function|return|if|else|for|while|interface|type|satisfies|as|of|true|false|test|expect)\b/g
  let last = 0
  let m: RegExpExecArray | null
  while ((m = re.exec(code))) {
    if (m.index > last) parts.push(code.slice(last, m.index))
    parts.push({ k: m[1] ? 'str' : 'kw', v: m[0] })
    last = re.lastIndex
  }
  if (last < code.length) parts.push(code.slice(last))
  return (
    <>
      {parts.map((p, i) => (typeof p === 'string' ? p : <span key={i} className={`hl-${p.k}`}>{p.v}</span>))}
      {comment && <span className="hl-com">{comment}</span>}
    </>
  )
}

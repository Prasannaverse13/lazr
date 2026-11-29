import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Logo } from '../components/Landing'
import { askAI } from '../components/seer'
import { compile, Highlight, Stage } from '../components/Workspace'
import { golden, verify, type Verdict } from '../engine/equivalence'
import { interpret, type Inputs } from '../engine/interpreter'
import { runGenerated } from '../engine/generator'
import type { Milestone, Step } from '../engine/plan'
import type { Program } from '../engine/cobol'
import runtimeSrc from '../engine/runtime.ts?raw'
import { Avatar, type Mood } from './Avatar'
import { analyze, answer, assignments, type Assignment, type Brief } from './chief'
import { useCrypt, type ProgramEntry } from './store'

/* ---------- the crew ---------- */

const BOTS = [
  { id: 'chief', name: 'Chief', title: 'Crew manager', color: '#FACC15', about: 'Takes your file first. Reads it and writes a briefing in the crew chat. Then hands out the work. Message any bot if you want something specific.' },
  { id: 'digger', name: 'Digger', title: 'Code archaeologist', color: '#F97316', about: 'Reads old COBOL line by line and maps every field, size and paragraph before anyone writes code.' },
  { id: 'scribe', name: 'Scribes', title: 'TypeScript writers', color: '#8B5CF6', about: 'Port paragraphs to typed TypeScript in parallel. Every line keeps a link to the COBOL line it came from.' },
  { id: 'keeper', name: 'Keeper', title: 'Reviewer', color: '#EC4899', about: 'Checks every new line the moment it lands, looking for drift in number rules and flow.' },
  { id: 'seer', name: 'Seer', title: 'Explainer', color: '#0EA5E9', about: 'Writes plain notes on what each paragraph does, so the next person understands the old logic.' },
  { id: 'warden', name: 'Warden', title: 'Test warden', color: '#10B981', about: 'Runs both programs on hundreds of random inputs. Same output or no ship.' },
] as const
type BotId = (typeof BOTS)[number]['id']
const botOf = (agentId: string): BotId => (agentId.startsWith('scribe') ? 'scribe' : (agentId as BotId))
const BOT = Object.fromEntries(BOTS.map((b) => [b.id, b])) as Record<BotId, (typeof BOTS)[number]>

/* ---------- chat log ---------- */

type Entry =
  | { kind: 'user'; id: number; at: number; text: string; to?: 'crew' | BotId }
  | { kind: 'bot'; id: number; at: number; bot: BotId; text: string; card?: 'picker' | 'help' | 'error' | 'brief' | 'assign'; error?: string; brief?: Brief; assign?: Assignment[]; private?: boolean }
  | { kind: 'job'; id: number; at: number; programId: string; key: number }

type NewEntry = Entry extends infer E ? (E extends Entry ? Omit<E, 'id' | 'at'> : never) : never

const clock = (ms: number) => {
  const s = Math.floor(ms / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
const wall = (ts: number) => new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 500)
}

let nextId = 1

export function CrewApp() {
  const { programs, add, mark, wipe } = useCrypt()
  const [leaving, setLeaving] = useState(false)
  const signOut = () => {
    wipe()
    window.location.hash = '#/'
  }
  const [log, setLog] = useState<Entry[]>(() => [
    { kind: 'bot', id: nextId++, at: Date.now(), bot: 'chief', text: 'Hi, I am Chief. I run the Lazr crew. Give me a COBOL program. I will read it first and brief the crew here. Then they bring it back as TypeScript and prove nothing changed.' },
    { kind: 'bot', id: nextId++, at: Date.now(), bot: 'chief', text: 'Pick one from the crypt, or drop a .cbl file anywhere in this chat. Want something specific? Open a bot and message it.', card: 'picker' },
  ])
  const [job, setJob] = useState<{ programId: string; key: number } | null>(null)
  const [t, setT] = useState(0)
  const [verdict, setVerdict] = useState<Verdict | null>(null)
  const [chat, setChat] = useState<'crew' | BotId>('crew')
  const [takeover, setTakeover] = useState(false)
  const [showPc, setShowPc] = useState(true)
  const [draft, setDraft] = useState('')
  const [drag, setDrag] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const feedRef = useRef<HTMLDivElement>(null)
  const [thinking, setThinking] = useState(false)
  const [seerBusy, setSeerBusy] = useState(false)
  const timers = useRef<number[]>([])
  const later = useCallback((fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms))
  }, [])
  useEffect(() => {
    const list = timers.current
    return () => list.forEach((id) => window.clearTimeout(id))
  }, [])

  const program = programs.find((p) => p.id === job?.programId)
  const built = useMemo(() => (program ? compile(program.source) : null), [program?.source]) // eslint-disable-line react-hooks/exhaustive-deps
  const plan = built?.ok ? built.c.plan : null
  const running = !!plan && t > 0 && !verdict

  const push = useCallback((e: NewEntry) => setLog((l) => [...l, { ...e, id: nextId++, at: Date.now() } as Entry]), [])

  const start = useCallback(
    (p: ProgramEntry) => {
      const b = compile(p.source)
      if (!b.ok) {
        push({ kind: 'bot', bot: 'digger', text: `I could not read ${p.file}.`, card: 'error', error: b.error })
        return
      }
      const key = Date.now()
      setJob({ programId: p.id, key })
      setT(0)
      setVerdict(null)
      setChat('crew')
      setShowPc(true)
      push({ kind: 'job', programId: p.id, key })
    },
    [push],
  )

  /* Chief reads the file first, briefs the group chat, hands out the work, then the crew starts */
  const intake = useCallback(
    (p: ProgramEntry) => {
      setChat('crew')
      setThinking(true)
      push({ kind: 'bot', bot: 'chief', text: `Got ${p.file}. Reading it now.` })
      later(() => {
        const b = compile(p.source)
        setThinking(false)
        if (!b.ok) {
          push({ kind: 'bot', bot: 'chief', text: `I could not read ${p.file}, so I did not send it to the crew.`, card: 'error', error: b.error })
          return
        }
        const brief = analyze(p.file, b.c)
        push({ kind: 'bot', bot: 'chief', text: `Here is my briefing for the crew on ${p.file}.`, card: 'brief', brief })
        later(() => {
          push({ kind: 'bot', bot: 'chief', text: 'Work is handed out. Message any of us if you need something specific.', card: 'assign', assign: assignments(brief) })
          later(() => start(p), 700)
          // Seer adds a plain summary when AI is switched on. If not, the crew goes on without it.
          setSeerBusy(true)
          void askAI(p.source).then((t) => {
            setSeerBusy(false)
            if (t) push({ kind: 'bot', bot: 'seer', text: t })
          })
        }, 900)
      }, 900)
    },
    [push, later, start],
  )

  const addFile = useCallback(
    async (f: File | undefined) => {
      if (!f) return
      const src = await f.text()
      const id = add(f.name, src)
      push({ kind: 'user', text: `Uploaded ${f.name}`, to: 'crew' })
      intake({ id, file: f.name, title: f.name, era: '', source: src, builtIn: false, status: 'new' })
    },
    [add, push, intake],
  )

  const MENTION = /^\W*(chief|digger|scribes?|keeper|seer|warden)\b[\s,:-]*/i
  const send = (raw: string) => {
    const text = raw.trim()
    if (!text) return
    const target: 'crew' | BotId = chat
    push({ kind: 'user', text, to: target })
    setDraft('')
    const q = text.toLowerCase()
    let who: BotId | null = target === 'crew' ? null : target
    let body = text
    if (target === 'crew') {
      const m = MENTION.exec(text)
      if (m) {
        who = m[1].toLowerCase().replace(/s$/, '') as BotId
        body = text.slice(m[0].length) || text
      }
    }
    const hit = programs.find((p) => q.includes(p.id) || q.includes(p.file.toLowerCase()) || q.includes(p.title.toLowerCase()))
    if (hit && (who === null || who === 'chief')) return intake(hit)
    if (who === null) {
      if (/(ship|file|download)/.test(q)) {
        if (verdict?.passed) return push({ kind: 'bot', bot: 'warden', text: 'The files are in my last message. Download them and drop them into one folder of your repo.' })
        return push({ kind: 'bot', bot: 'warden', text: 'Nothing to ship yet. Give Chief a program and I will prove it.' })
      }
      if (/(again|replay|restart)/.test(q) && program) return start(program)
      return push({ kind: 'bot', bot: 'chief', text: 'Tell me which program to raise. You can say a name, pick one below, or drop a .cbl file. To ask a bot something, start with its name like Digger what are the fields.', card: 'picker' })
    }
    const bot = who
    const reply = answer(bot, body, { file: program?.file, built: built?.ok ? built.c : null, verdict, running })
    const priv = target !== 'crew'
    if (bot === 'seer' && program) {
      setSeerBusy(true)
      void askAI(program.source, body).then((t) => {
        setSeerBusy(false)
        push({ kind: 'bot', bot, text: t ?? reply, private: priv })
      })
      return
    }
    later(() => push({ kind: 'bot', bot, text: reply, private: priv }), 500)
  }

  // Esc leaves full screen
  useEffect(() => {
    const on = (e: KeyboardEvent) => e.key === 'Escape' && setTakeover(false)
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [])

  // keep the feed pinned to the newest message
  const eventCount = plan ? plan.events.filter((e) => e.at <= t).length : 0
  useEffect(() => {
    const el = feedRef.current
    if (el && el.scrollHeight - el.scrollTop - el.clientHeight < 240) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  }, [log.length, eventCount, verdict, chat])

  /* moods and previews for the roster */
  const moodOf = (bot: BotId): Mood => {
    if (bot === 'seer' && seerBusy) return 'thinking'
    if (bot === 'chief') return thinking ? 'thinking' : verdict ? 'done' : running ? 'working' : 'idle'
    if (!plan) return 'idle'
    if (verdict) return 'done'
    const ids = plan.agents.filter((a) => botOf(a.id) === bot).map((a) => a.id)
    let cur: Step | undefined
    for (const s of plan.steps) if (ids.includes(s.agent) && s.start <= t) cur = s
    if (!cur) return t > 0 ? 'waiting' : 'idle'
    if (t > cur.start + cur.dur + 300) return 'idle'
    if (cur.kind === 'run' || (bot === 'seer' && cur.kind === 'scan')) return 'thinking'
    return 'working'
  }
  const lastLine = (bot: BotId): { text: string; when: string } => {
    if (plan) {
      const e = [...plan.events].reverse().find((x) => x.at <= t && botOf(x.agent) === bot)
      if (bot === 'warden' && verdict) return { text: verdict.passed ? `Proven equal on ${verdict.runs} inputs` : 'Found a mismatch', when: 'now' }
      if (e) return { text: bot === 'scribe' ? `${agentName(e.agent)} ${e.text}` : e.text.charAt(0).toUpperCase() + e.text.slice(1), when: clock(e.at) }
    }
    const m = [...log].reverse().find((x) => x.kind === 'bot' && x.bot === bot) as Extract<Entry, { kind: 'bot' }> | undefined
    return m ? { text: m.text, when: wall(m.at) } : { text: BOT[bot].title, when: '' }
  }
  const agentName = (id: string) => plan?.agents.find((a) => a.id === id)?.name ?? BOT[botOf(id)].name

  const crewMood: Mood = running ? 'working' : verdict ? 'done' : 'idle'

  return (
    <div className={`crew-app ${showPc ? 'with-pc' : ''}`}>
      {/* roster */}
      <aside className="roster">
        <a href="#/" className="brand">
          <Logo /> lazr
        </a>
        <button className={`rost ${chat === 'crew' ? 'on' : ''}`} onClick={() => setChat('crew')}>
          <span className="rost-group">
            {BOTS.slice(0, 4).map((b) => (
              <Avatar key={b.id} color={b.color} role={b.id} size={22} mood={crewMood} />
            ))}
          </span>
          <span className="rost-text">
            <b>The crew</b>
            <small>{running ? `Raising ${program?.file}` : verdict ? `${program?.file} ${verdict.passed ? 'proven' : 'mismatch'}` : 'Group chat, 6 bots'}</small>
          </span>
        </button>
        <p className="rost-head">Bots</p>
        {BOTS.map((b) => {
          const l = lastLine(b.id)
          return (
            <button key={b.id} className={`rost ${chat === b.id ? 'on' : ''}`} onClick={() => setChat(b.id)}>
              <Avatar color={b.color} role={b.id} mood={moodOf(b.id)} title={b.name} />
              <span className="rost-text">
                <b>
                  {b.name} <em>{b.title}</em>
                </b>
                <small>{l.text}</small>
              </span>
              <time>{l.when}</time>
            </button>
          )
        })}
        <div className="rost-foot">
          <p className="rost-head">Crypt</p>
          {programs.map((p) => (
            <button key={p.id} className="rost-prog" onClick={() => intake(p)} title={`Raise ${p.file}`}>
              <span className={`dot dot-${p.status}`} />
              <span className="mono">{p.file}</span>
            </button>
          ))}
          {leaving ? (
            <div className="rost-out ask" role="alertdialog" aria-label="Confirm sign out">
              <small>Clear your saved runs and files in this browser?</small>
              <span>
                <button className="out-yes" onClick={signOut}>
                  Yes, sign out
                </button>
                <button className="out-no" onClick={() => setLeaving(false)}>
                  Stay
                </button>
              </span>
            </div>
          ) : (
            <button className="rost-out" onClick={() => setLeaving(true)} title="Clears what this browser saved and returns to the home page">
              Sign out
            </button>
          )}
        </div>
      </aside>

      {/* conversation */}
      <main
        className={`convo ${drag ? 'drag' : ''}`}
        onDragOver={(e) => {
          e.preventDefault()
          setDrag(true)
        }}
        onDragLeave={(e) => e.currentTarget === e.target && setDrag(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDrag(false)
          addFile(e.dataTransfer.files[0])
        }}
      >
        <header className="convo-head">
          {chat === 'crew' ? (
            <>
              <span className="rost-group">
                {BOTS.map((b) => (
                  <Avatar key={b.id} color={b.color} role={b.id} size={26} mood={moodOf(b.id)} />
                ))}
              </span>
              <div>
                <b>The crew</b>
                <small>Chief, Digger, Scribes, Keeper, Seer and Warden</small>
              </div>
            </>
          ) : (
            <>
              <Avatar color={BOT[chat].color} role={chat} mood={moodOf(chat)} size={34} />
              <div>
                <b>{BOT[chat].name}</b>
                <small>{BOT[chat].title}</small>
              </div>
            </>
          )}
          {(
            <button className={`pc-toggle ${running ? 'live' : ''}`} onClick={() => setShowPc((x) => !x)} aria-pressed={showPc}>
              <span className="pc-icon" />
              Computer
            </button>
          )}
        </header>

        <div className="feed" ref={feedRef}>
          {chat !== 'crew' && (
            <div className="profile">
              <Avatar color={BOT[chat].color} role={chat} mood={moodOf(chat)} size={64} />
              <h2>{BOT[chat].name}</h2>
              <p>{BOT[chat].about}</p>
            </div>
          )}
          {log.map((e) => {
            if (e.kind === 'user') return (e.to ?? 'crew') === chat ? <UserMsg key={e.id} text={e.text} when={wall(e.at)} /> : null
            if (e.kind === 'bot') {
              if (e.private ? chat !== e.bot : chat !== 'crew' && chat !== e.bot) return null
              return (
                <BotMsg key={e.id} bot={e.bot} name={BOT[e.bot].name} when={wall(e.at)} mood={e.card === 'error' ? 'waiting' : 'idle'} text={e.text}>
                  {e.card === 'picker' && <Picker programs={programs} onPick={(p) => (push({ kind: 'user', text: `Raise ${p.file}`, to: 'crew' }), intake(p))} onUpload={() => fileRef.current?.click()} />}
                  {e.card === 'brief' && e.brief && <BriefCard b={e.brief} />}
                  {e.card === 'assign' && e.assign && <AssignCard list={e.assign} />}
                  {e.card === 'error' && <div className="card err-card">{e.error}</div>}
                </BotMsg>
              )
            }
            const p = programs.find((x) => x.id === e.programId)
            if (!p) return null
            if (e.key !== job?.key) return chat === 'crew' ? <PastJob key={e.id} p={p} /> : null
            return (
              <LiveJob
                key={e.id}
                p={p}
                built={built}
                t={t}
                verdict={verdict}
                filter={chat}
                agentName={agentName}
                onOpenPc={() => setShowPc(true)}
                onFull={() => setTakeover(true)}
                onAgain={() => start(p)}
              />
            )
          })}
        </div>

        <form
          className="composer"
          onSubmit={(e) => {
            e.preventDefault()
            send(draft)
          }}
        >
          <button type="button" className="attach" onClick={() => fileRef.current?.click()} aria-label="Attach a COBOL file">
            +
          </button>
          <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={chat === 'crew' ? 'Ask Chief to raise a program, or drop a .cbl file' : `Message ${BOT[chat].name}`} aria-label="Message" />
          <button className="btn dark small" type="submit" disabled={!draft.trim()}>
            Send
          </button>
          <input ref={fileRef} type="file" accept=".cbl,.cob,.cobol,.txt" hidden onChange={(e) => addFile(e.target.files?.[0])} />
        </form>
        {drag && <div className="drop-veil">Drop the .cbl file to hand it to the crew</div>}
      </main>

      {/* the crew's computer: idle preview before any job */}
      {!(program && built?.ok) && showPc && <IdleComputer programs={programs} onRaise={(p) => (push({ kind: 'user', text: `Raise ${p.file}`, to: 'crew' }), intake(p))} onHide={() => setShowPc(false)} />}

      {/* the crew's computer */}
      {program && built?.ok && (
        <section className={takeover ? 'takeover' : `computer ${showPc ? '' : 'hidden'}`}>
          {!takeover && (
            <header className="pc-head">
              <span className={`pc-icon ${running ? 'live' : ''}`} />
              <b>Crew computer</b>
              <span className="mono muted">{program.file}</span>
              <button className="link" onClick={() => setShowPc(false)} aria-label="Hide computer">
                Hide
              </button>
            </header>
          )}
          <Stage
            key={job!.key}
            source={program.source}
            fileName={program.file}
            autoStart
            variant={takeover ? 'full' : 'preview'}
            onProgress={setT}
            onTakeover={() => setTakeover((x) => !x)}
            onProof={() => setTakeover(false)}
            onFinish={(v) => {
              setVerdict(v)
              mark(program.id, { status: v.passed ? 'proven' : 'mismatch', runs: v.runs, ms: v.ms })
            }}
          />
        </section>
      )}
    </div>
  )
}

/* ---------- idle computer ---------- */

function IdleComputer({ programs, onRaise, onHide }: { programs: ProgramEntry[]; onRaise: (p: ProgramEntry) => void; onHide: () => void }) {
  const [sel, setSel] = useState(0)
  const p = programs[Math.min(sel, programs.length - 1)]
  const b = compile(p.source)
  const lines = p.source.replace(/\r/g, '').split('\n')
  const indent = Math.min(...lines.filter((l) => l.trim()).map((l) => l.length - l.trimStart().length))
  return (
    <section className="computer">
      <header className="pc-head">
        <span className="pc-icon" />
        <b>Crew computer</b>
        <span className="muted">Idle. Pick a program to raise.</span>
        <button className="link" onClick={onHide}>
          Hide
        </button>
      </header>
      <div className="idle-pc">
        <div className="idle-tabs" role="tablist">
          {programs.map((x, i) => (
            <button key={x.id} role="tab" aria-selected={i === sel} className={`ptab ${i === sel ? 'on' : ''}`} onClick={() => setSel(i)}>
              {x.file}
            </button>
          ))}
        </div>
        <section className="panel idle-src">
          <header>
            <span className="tag old">COBOL</span>
            <span className="pname">{p.title}</span>
            <span className="pname muted">{p.era}</span>
          </header>
          <div className="scroll">
            <pre className="code">
              {lines.map((l, i) => (
                <div key={i} className="ln read">
                  <span className="gut">{i + 1}</span>
                  <span className="txt">{l.slice(Math.min(indent, l.length - l.trimStart().length))}</span>
                </div>
              ))}
            </pre>
          </div>
        </section>
        <div className="idle-foot">
          {b.ok ? (
            <span className="muted">
              {b.c.plan.agents.length} agents will work on it. About {Math.round(b.c.plan.total / 1000)} seconds.
            </span>
          ) : (
            <span className="warn">{b.error}</span>
          )}
          <button className="btn dark" disabled={!b.ok} onClick={() => onRaise(p)}>
            Raise {p.file}
          </button>
        </div>
      </div>
    </section>
  )
}

/* ---------- messages ---------- */

function UserMsg({ text, when }: { text: string; when: string }) {
  return (
    <div className="msg me">
      <div className="bubble">{text}</div>
      <time>{when}</time>
    </div>
  )
}

function BotMsg({ bot, name, when, text, mood = 'idle', children }: { bot: BotId; name: string; when: string; text: string; mood?: Mood; children?: React.ReactNode }) {
  return (
    <div className="msg bot">
      <Avatar color={BOT[bot].color} role={bot} size={32} mood={mood} />
      <div className="msg-body">
        <div className="msg-meta">
          <b>{name}</b>
          <time>{when}</time>
        </div>
        <p>{text}</p>
        {children}
      </div>
    </div>
  )
}

function BriefCard({ b }: { b: Brief }) {
  return (
    <div className="card brief-card">
      <div className="proof-stats">
        <div>
          <small>Lines</small>
          <b>{b.lines}</b>
        </div>
        <div>
          <small>Fields</small>
          <b>{b.fields}</b>
        </div>
        <div>
          <small>Paragraphs</small>
          <b>{b.paragraphs.length}</b>
        </div>
        <div>
          <small>Inputs</small>
          <b>{b.inputs.length}</b>
        </div>
      </div>
      <div className="brief-paras">
        {b.paragraphs.map((p) => (
          <span key={p.name} className="chip mono" title={`Line ${p.line}`}>
            {p.name} <em>{p.stmts}</em>
          </span>
        ))}
      </div>
      <div className="brief-paras">
        {b.features.map((f) => (
          <span key={f} className="pill pill-new">
            {f}
          </span>
        ))}
      </div>
      <ul className="brief-risks">
        {b.risks.map((r) => (
          <li key={r}>{r}</li>
        ))}
      </ul>
      <small className="muted">
        {b.agents} agents will work on it. About {b.seconds} seconds.
      </small>
    </div>
  )
}

function AssignCard({ list }: { list: Assignment[] }) {
  return (
    <div className="card assign-card">
      {list.map((a) => (
        <div className="assign-row" key={a.bot}>
          <Avatar color={BOT[a.bot as BotId].color} role={a.bot} size={24} />
          <span>
            <b>{BOT[a.bot as BotId].name}</b> {a.task}
          </span>
        </div>
      ))}
    </div>
  )
}

function SysLine({ text, when }: { text: string; when: string }) {
  return (
    <div className="sys">
      <span>{text}</span>
      <time>{when}</time>
    </div>
  )
}

function Picker({ programs, onPick, onUpload }: { programs: ProgramEntry[]; onPick: (p: ProgramEntry) => void; onUpload: () => void }) {
  return (
    <div className="card picker">
      {programs.map((p) => {
        const b = compile(p.source)
        return (
          <button key={p.id} className="pick" onClick={() => onPick(p)}>
            <span className="mono">{p.file}</span>
            <b>{p.title}</b>
            <small>
              {p.era}
              {b.ok ? `. ${b.c.prog.paragraphs.length} paragraphs, ${b.c.prog.inputs.length} inputs` : ''}
            </small>
            {p.status !== 'new' && <span className={`pill pill-${p.status}`}>{p.status === 'proven' ? 'Proven' : p.status === 'mismatch' ? 'Mismatch' : 'Raised'}</span>}
          </button>
        )
      })}
      <button className="pick upload" onClick={onUpload}>
        <b>Upload your own</b>
        <small>A .cbl file. It stays in your browser.</small>
      </button>
    </div>
  )
}

function PastJob({ p }: { p: ProgramEntry }) {
  return (
    <div className="sys">
      <span>
        Earlier run of {p.file}
        {p.runs ? `: ${p.status === 'proven' ? 'proven' : 'mismatch'} on ${p.runs} inputs` : ''}
      </span>
    </div>
  )
}

function LiveJob(props: {
  p: ProgramEntry
  built: ReturnType<typeof compile> | null
  t: number
  verdict: Verdict | null
  filter: 'crew' | BotId
  agentName: (id: string) => string
  onOpenPc: () => void
  onFull: () => void
  onAgain: () => void
}) {
  const { p, built, t, verdict, filter, agentName } = props
  if (!built?.ok) return null
  const { prog, gen, plan } = built.c
  const show = (agent: string) => filter === 'crew' || botOf(agent) === filter
  const events = plan.events.filter((e) => e.at <= t && show(e.agent))

  const render = (e: Milestone, i: number) => {
    const bot = botOf(e.agent)
    const when = clock(e.at)
    if (e.kind === 'start' || e.kind === 'info' || e.kind === 'run') return <SysLine key={i} text={`${agentName(e.agent)} ${e.text}`} when={when} />
    if (e.kind === 'done' && e.lines) {
      const lines = gen.ts.slice(e.lines[0], e.lines[1] + 1).filter((l) => l.text.trim())
      return (
        <BotMsg key={i} bot={bot} name={agentName(e.agent)} when={when} text={`Finished ${e.text.replace(/^finished /, '')}. Keeper is on it.`}>
          <div className="card code-card">
            <div className="card-head">
              <span className="mono">{gen.fileName}</span>
              <button className="link" onClick={props.onOpenPc}>
                Open in computer
              </button>
            </div>
            <pre>
              {lines.slice(0, 7).map((l, k) => (
                <div key={k}>
                  <Highlight text={l.text.replace(/^ {2}/, '')} />
                </div>
              ))}
            </pre>
            {lines.length > 7 && <small>{lines.length - 7} more lines</small>}
          </div>
        </BotMsg>
      )
    }
    if (e.kind === 'note' && e.note !== undefined) {
      const n = plan.notes[e.note]
      return (
        <BotMsg key={i} bot={bot} name={agentName(e.agent)} when={when} text={`Here is what ${n.para} does.`}>
          <div className="card note-card">
            <b className="mono">{n.para}</b>
            <span>{n.text}</span>
          </div>
        </BotMsg>
      )
    }
    const cap = e.text.charAt(0).toUpperCase() + e.text.slice(1)
    return <BotMsg key={i} bot={bot} name={agentName(e.agent)} when={when} text={`${cap}.`} />
  }

  return (
    <>
      {filter === 'crew' && (
        <div className="sys job-start">
          <span>
            Job started: raise <b className="mono">{p.file}</b>. {plan.agents.length} agents on it.
          </span>
          <button className="link" onClick={props.onFull}>
            Watch full screen
          </button>
        </div>
      )}
      {events.map(render)}
      {verdict && show('warden') && (
        <>
          <BotMsg bot="warden" name="Warden" when={clock(plan.total)} mood="done" text={verdict.passed ? `Proven equal. ${gen.fileName} printed exactly what ${p.file} printed on all ${verdict.runs} random inputs.` : `I found an input where ${gen.fileName} and ${p.file} disagree.`}>
            <ProofCard prog={prog} js={gen.js} first={verdict} />
          </BotMsg>
          {verdict.passed && (
            <BotMsg bot="warden" name="Warden" when={clock(plan.total)} mood="done" text="Here are the files. Drop all four in one folder and the proof keeps running in your CI.">
              <ShipCard built={built} file={p.file} />
            </BotMsg>
          )}
          {filter === 'crew' && (
            <div className="sys">
              <span>Job done in {clock(plan.total)}.</span>
              <button className="link" onClick={props.onAgain}>
                Run it again
              </button>
            </div>
          )}
        </>
      )}
    </>
  )
}

function ProofCard({ prog, js, first }: { prog: Program; js: string; first: Verdict }) {
  const [v, setV] = useState(first)
  const [open, setOpen] = useState<'none' | 'cases' | 'try'>('none')
  const [inputs, setInputs] = useState<Inputs>({})
  const [mine, setMine] = useState<{ a: string; b: string } | null>(null)
  return (
    <div className={`card proof-card ${v.passed ? 'pass' : 'fail'}`}>
      <div className="proof-stats">
        <div>
          <small>Inputs tried</small>
          <b>{v.runs}</b>
        </div>
        <div>
          <small>Time</small>
          <b>{v.ms} ms</b>
        </div>
        <div>
          <small>Seed</small>
          <b>{v.seed}</b>
        </div>
        <div>
          <small>Result</small>
          <b className="res">{v.passed ? 'Same' : 'Differs'}</b>
        </div>
      </div>
      {v.counterexample && (
        <div className="two">
          <div>
            <small>COBOL printed for {JSON.stringify(v.counterexample.inputs)}</small>
            <pre>{v.counterexample.legacy.out.join('\n') || v.counterexample.legacy.error}</pre>
          </div>
          <div>
            <small>TypeScript printed</small>
            <pre>{v.counterexample.modern.out.join('\n') || v.counterexample.modern.error}</pre>
          </div>
        </div>
      )}
      <div className="card-actions">
        <button className={`chip ${open === 'cases' ? 'on' : ''}`} onClick={() => setOpen(open === 'cases' ? 'none' : 'cases')}>
          Sample cases
        </button>
        <button className={`chip ${open === 'try' ? 'on' : ''}`} onClick={() => setOpen(open === 'try' ? 'none' : 'try')}>
          Try your own input
        </button>
        <button className="chip" onClick={() => setV(verify(prog, js, 300, Math.floor(Math.random() * 99999)))}>
          Run again with a new seed
        </button>
      </div>
      {open === 'cases' && (
        <table className="tbl">
          <tbody>
            {v.samples.map((s, i) => (
              <tr key={i}>
                <td className="mono">
                  {Object.entries(s.inputs).map(([k, val]) => (
                    <div key={k}>
                      {k} {typeof val === 'number' ? +val.toFixed(3) : JSON.stringify(val)}
                    </div>
                  ))}
                </td>
                <td className="mono">
                  <pre className="out">{s.legacy.error ?? s.legacy.out.join('\n')}</pre>
                </td>
                <td>{s.same ? <span className="pill pill-proven">Same</span> : <span className="pill pill-mismatch">Differs</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {open === 'try' && (
        <form
          className="try-form row"
          onSubmit={(e) => {
            e.preventDefault()
            const a = interpret(prog, inputs)
            const b = runGenerated(js, prog, inputs)
            setMine({ a: a.error ?? a.out.join('\n'), b: b.error ?? b.out.join('\n') })
          }}
        >
          {prog.inputs.map((name) => {
            const pic = prog.fields.find((f) => f.name === name)!.pic
            return (
              <label key={name}>
                <span className="mono">{name}</span>
                <input value={String(inputs[name] ?? '')} inputMode={pic.kind === 'alpha' ? 'text' : 'decimal'} onChange={(e) => setInputs({ ...inputs, [name]: pic.kind === 'alpha' ? e.target.value : e.target.value === '' ? 0 : Number(e.target.value) })} />
              </label>
            )
          })}
          <button className="btn dark small" type="submit">
            Run both
          </button>
          {mine && (
            <div className="two wide">
              <div>
                <small>COBOL</small>
                <pre>{mine.a}</pre>
              </div>
              <div>
                <small>TypeScript {mine.a === mine.b ? '(same)' : '(different)'}</small>
                <pre>{mine.b}</pre>
              </div>
            </div>
          )}
        </form>
      )}
    </div>
  )
}

function ShipCard({ built, file }: { built: Extract<ReturnType<typeof compile>, { ok: true }>; file: string }) {
  const { prog, gen, plan } = built.c
  const files = useMemo(() => {
    const g = golden(prog, 200)
    return [
      { name: gen.fileName, about: 'The program, typed, with COBOL line links', text: gen.ts.map((l) => l.text).join('\n') + '\n' },
      { name: 'runtime.ts', about: 'Shared COBOL number rules', text: runtimeSrc },
      { name: `${gen.fnName}.test.ts`, about: 'Vitest file that replays every case', text: plan.tests.join('\n') + '\n' },
      { name: `${gen.fnName}.golden.json`, about: `${g.length} recorded runs of ${file}`, text: JSON.stringify(g, null, 2) + '\n' },
    ]
  }, [prog, gen, plan, file])
  return (
    <div className="card ship-card">
      {files.map((f) => (
        <div className="ship-row" key={f.name}>
          <span className="file-ic" />
          <span className="ship-name">
            <span className="mono">{f.name}</span>
            <small>{f.about}</small>
          </span>
          <button className="chip" onClick={() => download(f.name, f.text)}>
            Download
          </button>
        </div>
      ))}
      <div className="card-actions">
        <button className="btn dark small" onClick={() => files.forEach((f, i) => setTimeout(() => download(f.name, f.text), i * 250))}>
          Download all four
        </button>
        <code className="mono hint">npm i -D vitest && npx vitest run</code>
      </div>
    </div>
  )
}

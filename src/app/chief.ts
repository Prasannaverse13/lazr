import type { Compiled } from '../components/Workspace'

/** What Chief learns about a program before the crew starts. */
export interface Brief {
  file: string
  lines: number
  fields: number
  inputs: string[]
  paragraphs: { name: string; line: number; stmts: number }[]
  features: string[]
  risks: string[]
  agents: number
  scribes: number
  seconds: number
}

export interface Assignment {
  bot: string
  task: string
}

/* A loose view of statements so this file works as the engine grows new kinds. */
interface Loose {
  k: string
  op?: string
  times?: unknown
  until?: unknown
  then?: Loose[]
  else?: Loose[]
  branches?: { body?: Loose[] }[]
}

function walk(list: Loose[], f: (s: Loose) => void) {
  for (const s of list) {
    f(s)
    if (s.then) walk(s.then, f)
    if (s.else) walk(s.else, f)
    if (s.branches) for (const b of s.branches) walk(b.body ?? [], f)
  }
}

export function analyze(file: string, c: Compiled): Brief {
  const { prog, plan } = c
  const feats = new Set<string>()
  const paragraphs = prog.paragraphs.map((p) => {
    let stmts = 0
    walk(p.body as unknown as Loose[], (s) => {
      stmts++
      if (s.k === 'arith') feats.add((s.op ?? 'arith').toUpperCase())
      else if (s.k === 'perform') feats.add(s.until ? 'PERFORM UNTIL' : s.times ? 'PERFORM TIMES' : 'PERFORM')
      else if (s.k === 'goto') feats.add('GO TO')
      else if (s.k === 'stop') feats.add('STOP RUN')
      else feats.add(s.k.toUpperCase())
    })
    return { name: p.name, line: p.line, stmts }
  })

  const decimals = prog.fields.filter((f) => f.pic.kind === 'num' && f.pic.dec > 0).length
  const unsigned = prog.fields.filter((f) => f.pic.kind === 'num' && !f.pic.signed).length
  const risks: string[] = []
  if (feats.has('DIVIDE')) risks.push('Divide found. A zero divide raises SIZE_ERROR in both programs.')
  if (feats.has('PERFORM UNTIL')) risks.push('PERFORM UNTIL can loop forever. The loop limit is 10000.')
  if (decimals) risks.push(`${decimals} fields have decimals. COBOL cuts extra digits and does not round.`)
  if (unsigned) risks.push(`${unsigned} numeric fields are unsigned. They drop the minus sign.`)
  if (feats.has('GO TO')) risks.push('GO TO jumps between paragraphs. Keeper checks every jump.')
  if (feats.has('EVALUATE')) risks.push('EVALUATE picks the first match only. There is no fall through.')
  if (!risks.length) risks.push('No special risks found.')

  return {
    file,
    lines: prog.lines.filter((l) => l.trim()).length,
    fields: prog.fields.length,
    inputs: prog.inputs,
    paragraphs,
    features: [...feats],
    risks,
    agents: plan.agents.length,
    scribes: plan.agents.filter((a) => a.id.startsWith('scribe')).length,
    seconds: Math.round(plan.total / 1000),
  }
}

export function assignments(b: Brief): Assignment[] {
  return [
    { bot: 'digger', task: `Map ${b.fields} fields and ${b.paragraphs.length} paragraphs.` },
    { bot: 'scribe', task: `${b.scribes} ${b.scribes === 1 ? 'Scribe ports' : 'Scribes port'} the paragraphs to TypeScript in parallel.` },
    { bot: 'keeper', task: `Review every new line. Watch ${b.risks[0] === 'No special risks found.' ? 'the number rules' : `${b.risks.length} ${b.risks.length === 1 ? 'risk' : 'risks'}`}.` },
    { bot: 'seer', task: 'Write a plain note for each paragraph.' },
    { bot: 'warden', task: 'Prove it on 300 random inputs. Same output or no ship.' },
  ]
}

const picText = (p: { kind: string; int: number; dec: number; signed: boolean; len: number }) =>
  p.kind === 'alpha' ? `${p.len} characters` : `${p.int}${p.dec ? `.${p.dec}` : ''} digits${p.signed ? ', signed' : ''}`

export interface AnswerCtx {
  file?: string
  built: Compiled | null
  verdict: { passed: boolean; runs: number; ms: number } | null
  running: boolean
}

/** Short rule based answers. Nothing leaves the browser. */
export function answer(bot: string, ask: string, ctx: AnswerCtx): string {
  const q = ask.toLowerCase()
  const c = ctx.built
  if (!c || !ctx.file) {
    if (bot === 'chief') return 'I have no program yet. Upload a .cbl file to me or pick one from the crypt and I will brief the crew.'
    return 'There is nothing for me to look at yet. Upload a .cbl file to Chief first.'
  }
  const { prog, gen, plan } = c
  const file = ctx.file

  if (bot === 'chief') {
    if (ctx.running) return `The crew is working on ${file}. Open the group chat to watch.`
    if (ctx.verdict) return `${file} is ${ctx.verdict.passed ? 'proven equal' : 'a mismatch'} on ${ctx.verdict.runs} inputs. Ask Warden for the files.`
    return `I have ${file} ready. Say raise ${file} and I will start the crew.`
  }

  if (bot === 'digger') {
    if (/field|pic|variable|data/.test(q)) return prog.fields.map((f) => `${f.name}: ${picText(f.pic)}`).join('. ') + '.'
    if (/input|accept/.test(q)) return prog.inputs.length ? `Inputs are ${prog.inputs.join(', ')}.` : 'This program asks for no input.'
    if (/para|section|flow/.test(q)) return `Paragraphs in order: ${prog.paragraphs.map((p) => p.name).join(', ')}.`
    return `In ${file} I found ${prog.fields.length} fields and ${prog.paragraphs.length} paragraphs. Ask me about fields, inputs or paragraphs.`
  }

  if (bot === 'scribe') {
    const n = gen.ts.filter((l) => l.text.trim()).length
    const s = plan.agents.filter((a) => a.id.startsWith('scribe')).length
    return `I write ${n} lines of TypeScript in ${gen.fileName} with ${s} ${s === 1 ? 'Scribe' : 'Scribes'}. Every line ends with a // L number that points to its COBOL line.`
  }

  if (bot === 'keeper') {
    const b = analyze(file, c)
    return `I watch these in ${file}: ${b.risks.join(' ')}`
  }

  if (bot === 'seer') {
    const hit = plan.notes.find((n) => q.includes(n.para.toLowerCase()))
    if (hit) return `${hit.para}: ${hit.text}`
    return `Ask me about a paragraph. I have notes on ${plan.notes.map((n) => n.para).join(', ')}.`
  }

  if (bot === 'warden') {
    if (ctx.verdict) return ctx.verdict.passed ? `Proven equal. Both programs printed the same on ${ctx.verdict.runs} random inputs in ${ctx.verdict.ms} ms. Ask me for the files and I will point you to the download card.` : 'I found an input where the two programs disagree. The proof card shows it.'
    return 'I make random inputs that fit each field. I run COBOL and TypeScript on all of them and compare. I start when the Scribes finish.'
  }

  return 'I am not sure. Try the group chat.'
}

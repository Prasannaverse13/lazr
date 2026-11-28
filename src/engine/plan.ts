// Turns a parsed program into a timeline of agent actions.
// The workspace plays this timeline and moves each agent's cursor to the
// line it is working on, so people can watch the crew work together.

import type { Program, Stmt } from './cobol'
import type { GenLine } from './generator'

export type Panel = 'legacy' | 'modern' | 'tests' | 'notes' | 'proof'
export type Kind = 'scan' | 'write' | 'review' | 'note' | 'test' | 'run' | 'idle'

export interface Agent {
  id: string
  name: string
  role: string
  color: string
}

export interface Step {
  agent: string
  kind: Kind
  panel: Panel
  line: number // 1 based line in that panel
  start: number
  dur: number
  say: string
}

export interface Milestone {
  at: number
  agent: string
  text: string
  kind?: 'start' | 'done' | 'note' | 'info' | 'run'
  lines?: [number, number]
  note?: number
}

export interface Plan {
  events: Milestone[]
  agents: Agent[]
  steps: Step[]
  total: number
  notes: { para: string; line: number; text: string }[]
  tests: string[]
  modernCount: number
}

const BASE = { digger: '#F97316', scribe: ['#8B5CF6', '#6366F1', '#A855F7', '#7C3AED'], keeper: '#EC4899', seer: '#0EA5E9', warden: '#10B981' }

export function describePara(body: Stmt[]): string {
  const reads: string[] = []
  const prints: number[] = []
  const calls: string[] = []
  const branches: number[] = []
  const writes = new Set<string>()
  let loops = 0
  let stops = false
  const walk = (ss: Stmt[]) => {
    for (const s of ss) {
      if (s.k === 'accept') reads.push(s.target)
      if (s.k === 'display') prints.push(s.line)
      if (s.k === 'perform') {
        calls.push(s.para)
        if (s.until || s.times) loops++
      }
      if (s.k === 'if') {
        branches.push(s.line)
        walk(s.then)
        walk(s.else)
      }
      if (s.k === 'move' || s.k === 'compute' || s.k === 'arith') writes.add(s.target)
      if (s.k === 'stop') stops = true
    }
  }
  walk(body)
  const parts: string[] = []
  if (reads.length) parts.push(`Reads ${reads.join(' and ')}.`)
  if (branches.length) parts.push(`Makes ${branches.length} decision${branches.length > 1 ? 's' : ''}.`)
  if (writes.size) parts.push(`Updates ${[...writes].join(' and ')}.`)
  if (calls.length) parts.push(`${loops ? 'Loops through' : 'Calls'} ${[...new Set(calls)].join(' and ')}.`)
  if (prints.length) parts.push(`Prints ${prints.length} line${prints.length > 1 ? 's' : ''}.`)
  if (stops) parts.push('Ends the run.')
  return parts.join(' ') || 'Does nothing yet.'
}

export function testFile(prog: Program, fnName: string): string[] {
  return [
    `import { expect, test } from 'vitest'`,
    `import { ${fnName} } from './${fnName}'`,
    `import golden from './${fnName}.golden.json'`,
    ``,
    `// Warden recorded these cases by running ${prog.id}.cbl.`,
    `// The new code must print the same lines, or fail the same way.`,
    `test.each(golden)('${fnName} matches ${prog.id}.cbl, case %#', ({ input, output, error }) => {`,
    `  if (error) expect(() => ${fnName}(input)).toThrow(error)`,
    `  else expect(${fnName}(input)).toEqual(output)`,
    `})`,
  ]
}

export function makePlan(prog: Program, modern: GenLine[], fnName: string): Plan {
  const lines = prog.lines
  const paraCount = prog.paragraphs.length
  const scribeCount = Math.min(4, paraCount + 1)
  const agents: Agent[] = [
    { id: 'digger', name: 'Digger', role: 'Reads the COBOL', color: BASE.digger },
    ...Array.from({ length: scribeCount }, (_, i) => ({ id: `scribe${i + 1}`, name: scribeCount > 1 ? `Scribe ${i + 1}` : 'Scribe', role: 'Writes TypeScript', color: BASE.scribe[i] })),
    { id: 'keeper', name: 'Keeper', role: 'Reviews each line', color: BASE.keeper },
    { id: 'seer', name: 'Seer', role: 'Explains the logic', color: BASE.seer },
    { id: 'warden', name: 'Warden', role: 'Proves it with tests', color: BASE.warden },
  ]
  const steps: Step[] = []

  // Digger scans every non blank legacy line.
  const scanAt = new Map<number, number>()
  let t = 200
  for (let i = 0; i < lines.length; i++) {
    const txt = lines[i].trim()
    if (!txt) continue
    const dur = 220 + Math.min(txt.length, 60) * 5
    steps.push({ agent: 'digger', kind: 'scan', panel: 'legacy', line: i + 1, start: t, dur, say: `reading line ${i + 1}` })
    scanAt.set(i + 1, t + dur)
    t += dur
  }
  const scanDone = t
  const digEvents: Milestone[] = []
  if (prog.fields.length) digEvents.push({ at: scanAt.get(prog.fields[prog.fields.length - 1].line) ?? 0, agent: 'digger', text: `mapped ${prog.fields.length} fields, ${prog.inputs.length} of them inputs` })
  prog.paragraphs.forEach((p, i) => {
    const endLine = (prog.paragraphs[i + 1]?.line ?? lines.length + 1) - 1
    let at = 0
    for (let l = endLine; l >= p.line; l--) if (scanAt.has(l)) {
      at = scanAt.get(l)!
      break
    }
    digEvents.push({ at, agent: 'digger', text: `read ${p.name}`, kind: 'info' })
  })
  digEvents.push({ at: scanDone, agent: 'digger', text: 'finished reading the program' })
  const seenBy = (line: number) => {
    for (let l = line; l <= lines.length; l++) if (scanAt.has(l)) return scanAt.get(l)!
    return scanDone
  }

  // Split modern lines into groups: header, one per paragraph function, footer.
  const groups: { from: number; to: number; ready: number; name: string }[] = []
  const fnStarts = modern.map((l, i) => (/^\s*function \w+Para\(\)/.test(l.text) ? i : -1)).filter((i) => i >= 0)
  const footerStart = modern.findIndex((l) => /^\s*(const paraList|for \(const para of)/.test(l.text))
  const lastFieldLine = prog.fields[prog.fields.length - 1]?.line ?? 1
  groups.push({ from: 0, to: (fnStarts[0] ?? footerStart) - 1, ready: seenBy(lastFieldLine), name: 'fields and types' })
  fnStarts.forEach((s, k) => {
    const end = (fnStarts[k + 1] ?? footerStart) - 1
    groups.push({ from: s, to: end, ready: seenBy(prog.paragraphs[k].line), name: prog.paragraphs[k].name })
  })
  groups.push({ from: footerStart, to: modern.length - 1, ready: scanDone, name: 'the entry point' })

  const events: Milestone[] = []
  const writeEnd: { line: number; at: number }[] = []
  const free = new Array(scribeCount).fill(0)
  for (const g of groups) {
    // the scribe that frees up first takes the next group
    let k = 0
    for (let i = 1; i < scribeCount; i++) if (free[i] < free[k]) k = i
    let at = Math.max(free[k], g.ready)
    events.push({ at, agent: agents[1 + k].id, text: `started porting ${g.name}`, kind: 'start' })
    for (let i = g.from; i <= g.to; i++) {
      const text = modern[i].text
      const dur = text.trim() ? 90 + Math.min(text.length, 90) * 6 : 40
      const src = modern[i].src
      steps.push({ agent: agents[1 + k].id, kind: 'write', panel: 'modern', line: i + 1, start: at, dur, say: src ? `porting line ${src}` : 'writing' })
      writeEnd.push({ line: i + 1, at: at + dur })
      at += dur
    }
    events.push({ at, agent: agents[1 + k].id, text: `finished ${g.name}, ${g.to - g.from + 1} lines`, kind: 'done', lines: [g.from, g.to] })
    free[k] = at
  }

  // Keeper reviews lines once they exist.
  writeEnd.sort((a, b) => a.at - b.at)
  let kt = 0
  for (const w of writeEnd) {
    if (!modern[w.line - 1].text.trim()) continue
    const start = Math.max(kt, w.at + 120)
    steps.push({ agent: 'keeper', kind: 'review', panel: 'modern', line: w.line, start, dur: 110, say: `checking line ${w.line}` })
    kt = start + 110
  }

  // Seer explains each paragraph once Digger has read it.
  const notes = prog.paragraphs.map((p) => ({ para: p.name, line: p.line, text: describePara(p.body) }))
  let st = 0
  prog.paragraphs.forEach((p, i) => {
    const nextLine = prog.paragraphs[i + 1]?.line ?? lines.length
    const ready = seenBy(nextLine - 1)
    const s1 = Math.max(st, seenBy(p.line))
    steps.push({ agent: 'seer', kind: 'scan', panel: 'legacy', line: p.line, start: s1, dur: Math.max(400, ready - s1), say: `studying ${p.name}` })
    const s2 = Math.max(s1 + 400, ready)
    steps.push({ agent: 'seer', kind: 'note', panel: 'notes', line: i + 1, start: s2, dur: 900, say: `explaining ${p.name}` })
    events.push({ at: s2 + 900, agent: 'seer', text: `explained ${p.name}`, kind: 'note', note: i })
    st = s2 + 900
  })

  // Warden drafts the property test, then runs it after everything is written.
  const tests = testFile(prog, fnName)
  let wt = seenBy(lastFieldLine)
  tests.forEach((txt, i) => {
    const dur = txt.trim() ? 120 + txt.length * 7 : 40
    steps.push({ agent: 'warden', kind: 'test', panel: 'tests', line: i + 1, start: wt, dur, say: 'drafting the property test' })
    wt += dur
  })
  events.push({ at: wt, agent: 'warden', text: 'drafted the golden test' })
  if (kt) events.push({ at: kt, agent: 'keeper', text: 'reviewed every line' })
  const allWritten = Math.max(...writeEnd.map((w) => w.at), wt, kt, st)
  steps.push({ agent: 'warden', kind: 'run', panel: 'proof', line: 1, start: allWritten + 200, dur: 1600, say: 'running 300 random inputs' })
  const total = allWritten + 2600
  events.push({ at: allWritten + 200, agent: 'warden', text: 'is running 300 random inputs on both programs', kind: 'run' })
  events.push(...digEvents)
  events.sort((a, b) => a.at - b.at)

  steps.sort((a, b) => a.start - b.start)
  return { agents, steps, total, notes, tests, modernCount: modern.length, events }
}

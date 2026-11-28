// A small, honest COBOL subset parser. It covers the shape of classic batch
// business programs: WORKING-STORAGE fields with PIC clauses, paragraphs,
// ACCEPT, MOVE, ADD, SUBTRACT, MULTIPLY, DIVIDE, COMPUTE, IF/ELSE, PERFORM
// (plain, TIMES, UNTIL), EVALUATE/WHEN/END-EVALUATE, GO TO, DISPLAY and STOP RUN.

import type { Pic } from './runtime'

export type Expr =
  | { k: 'num'; v: number }
  | { k: 'str'; v: string }
  | { k: 'var'; name: string }
  | { k: 'neg'; e: Expr }
  | { k: 'bin'; op: '+' | '-' | '*' | '/'; a: Expr; b: Expr }

export type CmpOp = '>' | '<' | '=' | '>=' | '<=' | '<>'

export type Cond =
  | { k: 'cmp'; op: CmpOp; a: Expr; b: Expr }
  | { k: 'and' | 'or'; a: Cond; b: Cond }
  | { k: 'not'; c: Cond }

/** One WHEN branch inside an EVALUATE. `other` means WHEN OTHER. */
export interface WhenBranch {
  /** The value or condition to match (absent when `other` is true). */
  match?: Expr | Cond
  other: boolean
  body: Stmt[]
  line: number
}

export type Stmt =
  | { k: 'accept'; target: string; line: number }
  | { k: 'move'; src: Expr; target: string; line: number }
  | { k: 'arith'; op: 'add' | 'subtract' | 'multiply' | 'divide'; src: Expr; target: string; line: number }
  | { k: 'compute'; target: string; e: Expr; line: number }
  | { k: 'if'; cond: Cond; then: Stmt[]; else: Stmt[]; line: number; endLine: number }
  | { k: 'evaluate'; subject: Expr | 'TRUE'; branches: WhenBranch[]; line: number; endLine: number }
  | { k: 'goto'; para: string; line: number }
  | { k: 'display'; items: Expr[]; line: number }
  | { k: 'perform'; para: string; times?: Expr; until?: Cond; line: number }
  | { k: 'stop'; line: number }

export interface Field {
  name: string
  pic: Pic
  value?: number | string
  line: number
}

export interface Paragraph {
  name: string
  line: number
  body: Stmt[]
}

export interface Program {
  id: string
  fields: Field[]
  paragraphs: Paragraph[]
  inputs: string[]
  lines: string[]
}

export class ParseError extends Error {
  line: number
  constructor(msg: string, line: number) {
    super(`Line ${line}: ${msg}`)
    this.line = line
  }
}

interface Tok {
  t: 'word' | 'num' | 'str' | 'op' | 'dot'
  v: string
  line: number
}

export function parsePic(raw: string, line: number): Pic {
  const s = raw.toUpperCase().replace(/([9XV])\((\d+)\)/g, (_, c: string, n: string) => c.repeat(Number(n)))
  if (/^X+$/.test(s)) return { kind: 'alpha', int: 0, dec: 0, signed: false, len: s.length }
  const m = /^(S)?(9+)(?:V(9+))?$/.exec(s)
  if (!m) throw new ParseError(`Unsupported PIC ${raw}`, line)
  const int = m[2].length
  const dec = m[3]?.length ?? 0
  if (int + dec > 15) throw new ParseError(`PIC ${raw} is wider than 15 digits`, line)
  return { kind: 'num', int, dec, signed: !!m[1], len: int + dec }
}

function cleanLines(src: string): string[] {
  return src.replace(/\r/g, '').split('\n')
}

function isComment(l: string): boolean {
  const t = l.trimStart()
  return t.startsWith('*') || t.startsWith('*>')
}

function tokenize(lines: string[], from: number): Tok[] {
  const toks: Tok[] = []
  const re = /\s*(?:("[^"]*"|'[^']*')|(\d+(?:\.\d+)?)(?![A-Za-z])|([A-Za-z][A-Za-z0-9]*(?:-[A-Za-z0-9]+)*)|(>=|<=|<>|[()+\-*/><=])|(\.))/y
  for (let i = from; i < lines.length; i++) {
    const l = lines[i]
    if (isComment(l)) continue
    re.lastIndex = 0
    let pos = 0
    while (pos < l.length) {
      if (/^\s*$/.test(l.slice(pos))) break
      re.lastIndex = pos
      const m = re.exec(l)
      if (!m) throw new ParseError(`Cannot read "${l.slice(pos).trim()}"`, i + 1)
      pos = re.lastIndex
      if (m[1]) toks.push({ t: 'str', v: m[1].slice(1, -1), line: i + 1 })
      else if (m[2]) toks.push({ t: 'num', v: m[2], line: i + 1 })
      else if (m[3]) toks.push({ t: 'word', v: m[3].toUpperCase(), line: i + 1 })
      else if (m[4]) toks.push({ t: 'op', v: m[4], line: i + 1 })
      else if (m[5]) toks.push({ t: 'dot', v: '.', line: i + 1 })
    }
  }
  return toks
}

const STMT_START = new Set(['ACCEPT', 'MOVE', 'ADD', 'SUBTRACT', 'MULTIPLY', 'DIVIDE', 'COMPUTE', 'IF', 'DISPLAY', 'PERFORM', 'STOP', 'ELSE', 'END-IF', 'EVALUATE', 'WHEN', 'END-EVALUATE', 'GO'])

export function parse(src: string): Program {
  const lines = cleanLines(src)
  let id = 'PROGRAM'
  const fields: Field[] = []
  let procLine = -1
  let inStorage = false

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i]
    if (isComment(raw)) continue
    const l = raw.trim().toUpperCase()
    if (!l) continue
    const pid = /^PROGRAM-ID\.\s*([A-Z0-9-]+)/.exec(l)
    if (pid) id = pid[1]
    if (l.startsWith('WORKING-STORAGE SECTION')) inStorage = true
    if (l.startsWith('PROCEDURE DIVISION')) {
      procLine = i + 1
      break
    }
    if (inStorage) {
      const m = /^(01|77|05)\s+([A-Z][A-Z0-9-]*)\s+PIC(?:TURE)?\s+(\S+?)(?:\s+VALUE\s+(.+?))?\.?$/.exec(raw.trim().toUpperCase())
      if (m) {
        const pic = parsePic(m[3].replace(/\.$/, ''), i + 1)
        let value: number | string | undefined
        if (m[4] !== undefined) {
          const vraw = raw.trim().replace(/\.$/, '').split(/\s+VALUE\s+/i)[1]
          if (/^["'].*["']$/.test(vraw)) value = vraw.slice(1, -1)
          else if (/^(ZERO|ZEROS|ZEROES)$/i.test(vraw)) value = 0
          else if (/^(SPACE|SPACES)$/i.test(vraw)) value = ''
          else value = Number(vraw)
        }
        if (fields.some((f) => f.name === m[2])) throw new ParseError(`Field ${m[2]} declared twice`, i + 1)
        fields.push({ name: m[2], pic, value, line: i + 1 })
      } else if (/^\d\d\s/.test(l)) {
        throw new ParseError(`Unsupported data item "${raw.trim()}"`, i + 1)
      }
    }
  }
  if (procLine < 0) throw new ParseError('Missing PROCEDURE DIVISION', lines.length)

  const toks = tokenize(lines, procLine)
  let p = 0
  const fieldNames = new Set(fields.map((f) => f.name))
  const peek = (o = 0) => toks[p + o]
  const next = () => {
    const t = toks[p++]
    if (!t) throw new ParseError('Unexpected end of program', lines.length)
    return t
  }
  const lastLine = () => toks[Math.max(0, p - 1)]?.line ?? lines.length
  const expectWord = (w: string) => {
    const t = next()
    if (t.t !== 'word' || t.v !== w) throw new ParseError(`Expected ${w} but found ${t.v}`, t.line)
  }
  const field = (): string => {
    const t = next()
    if (t.t !== 'word') throw new ParseError(`Expected a field name but found ${t.v}`, t.line)
    if (!fieldNames.has(t.v)) throw new ParseError(`Unknown field ${t.v}`, t.line)
    return t.v
  }

  // expressions
  const primary = (): Expr => {
    const t = next()
    if (t.t === 'num') return { k: 'num', v: Number(t.v) }
    if (t.t === 'str') return { k: 'str', v: t.v }
    if (t.t === 'op' && t.v === '(') {
      const e = expr()
      const c = next()
      if (c.v !== ')') throw new ParseError('Missing )', c.line)
      return e
    }
    if (t.t === 'op' && t.v === '-') return { k: 'neg', e: primary() }
    if (t.t === 'word' && (t.v === 'ZERO' || t.v === 'ZEROS' || t.v === 'ZEROES')) return { k: 'num', v: 0 }
    if (t.t === 'word' && fieldNames.has(t.v)) return { k: 'var', name: t.v }
    throw new ParseError(`Unexpected ${t.v} in expression`, t.line)
  }
  const term = (): Expr => {
    let a = primary()
    while (peek()?.t === 'op' && (peek().v === '*' || peek().v === '/')) {
      const op = next().v as '*' | '/'
      a = { k: 'bin', op, a, b: primary() }
    }
    return a
  }
  function expr(): Expr {
    let a = term()
    while (peek()?.t === 'op' && (peek().v === '+' || peek().v === '-')) {
      const op = next().v as '+' | '-'
      a = { k: 'bin', op, a, b: term() }
    }
    return a
  }

  // conditions
  const relOp = (): CmpOp => {
    const t = next()
    if (t.t === 'op' && ['>', '<', '=', '>=', '<=', '<>'].includes(t.v)) return t.v as CmpOp
    if (t.t === 'word') {
      let neg = false
      let w = t.v
      if (w === 'IS') w = next().v
      if (w === 'NOT') {
        neg = true
        w = next().v
      }
      let op: '>' | '<' | '='
      if (w === 'GREATER') op = '>'
      else if (w === 'LESS') op = '<'
      else if (w === 'EQUAL' || w === '=') op = '='
      else if (w === '>' || w === '<') op = w
      else throw new ParseError(`Unknown comparison ${w}`, t.line)
      if (peek()?.v === 'THAN' || peek()?.v === 'TO') next()
      if (!neg) return op
      return op === '>' ? '<=' : op === '<' ? '>=' : '<>'
    }
    throw new ParseError(`Expected a comparison but found ${t.v}`, t.line)
  }
  const simpleCond = (): Cond => {
    if (peek()?.v === 'NOT') {
      next()
      return { k: 'not', c: simpleCond() }
    }
    const a = expr()
    const op = relOp()
    return { k: 'cmp', op, a, b: expr() }
  }
  const andCond = (): Cond => {
    let a = simpleCond()
    while (peek()?.v === 'AND') {
      next()
      a = { k: 'and', a, b: simpleCond() }
    }
    return a
  }
  const cond = (): Cond => {
    let a = andCond()
    while (peek()?.v === 'OR') {
      next()
      a = { k: 'or', a, b: andCond() }
    }
    return a
  }

  // statements
  const stmt = (): Stmt => {
    const t = next()
    const line = t.line
    if (t.t !== 'word') throw new ParseError(`Unexpected ${t.v}`, line)
    switch (t.v) {
      case 'ACCEPT':
        return { k: 'accept', target: field(), line }
      case 'MOVE': {
        const src = primary()
        expectWord('TO')
        return { k: 'move', src, target: field(), line }
      }
      case 'ADD': {
        const src = primary()
        expectWord('TO')
        return { k: 'arith', op: 'add', src, target: field(), line }
      }
      case 'SUBTRACT': {
        const src = primary()
        expectWord('FROM')
        return { k: 'arith', op: 'subtract', src, target: field(), line }
      }
      case 'MULTIPLY': {
        const src = primary()
        expectWord('BY')
        return { k: 'arith', op: 'multiply', src, target: field(), line }
      }
      case 'DIVIDE': {
        const src = primary()
        expectWord('INTO')
        return { k: 'arith', op: 'divide', src, target: field(), line }
      }
      case 'COMPUTE': {
        const target = field()
        const eq = next()
        if (eq.v !== '=') throw new ParseError('Expected = after COMPUTE target', eq.line)
        return { k: 'compute', target, e: expr(), line }
      }
      case 'DISPLAY': {
        const items: Expr[] = []
        while (peek() && peek().t !== 'dot' && !(peek().t === 'word' && STMT_START.has(peek().v) && !fieldNames.has(peek().v))) {
          items.push(primary())
        }
        if (!items.length) throw new ParseError('DISPLAY needs at least one item', line)
        return { k: 'display', items, line }
      }
      case 'PERFORM': {
        const pt = next()
        if (pt.t !== 'word') throw new ParseError('PERFORM needs a paragraph name', pt.line)
        const s: Stmt = { k: 'perform', para: pt.v, line }
        if (peek()?.v === 'UNTIL') {
          next()
          s.until = cond()
        } else if (peek() && peek().t !== 'dot' && peek(1)?.v === 'TIMES') {
          s.times = primary()
          next()
        }
        return s
      }
      case 'STOP':
        expectWord('RUN')
        return { k: 'stop', line }
      case 'GO': {
        expectWord('TO')
        const pt = next()
        if (pt.t !== 'word') throw new ParseError('GO TO needs a paragraph name', pt.line)
        return { k: 'goto', para: pt.v, line }
      }
      case 'EVALUATE': {
        // EVALUATE TRUE  — each WHEN carries a full condition
        // EVALUATE expr  — each WHEN carries a value compared with = to the subject
        let subject: Expr | 'TRUE'
        if (peek()?.v === 'TRUE') {
          next()
          subject = 'TRUE'
        } else {
          subject = expr()
        }
        const branches: WhenBranch[] = []
        for (;;) {
          // skip dots between WHENs
          while (peek()?.t === 'dot') next()
          const n2 = peek()
          if (!n2) throw new ParseError('EVALUATE without END-EVALUATE', line)
          if (n2.t === 'word' && n2.v === 'END-EVALUATE') {
            next()
            break
          }
          if (n2.t !== 'word' || n2.v !== 'WHEN') throw new ParseError(`Expected WHEN or END-EVALUATE but found ${n2.v}`, n2.line)
          next() // consume WHEN
          const wline = n2.line
          let other = false
          let match: Expr | Cond | undefined
          if (peek()?.v === 'OTHER') {
            next()
            other = true
          } else {
            // in EVALUATE TRUE mode: each WHEN carries a condition; otherwise a value expr
            match = subject === 'TRUE' ? cond() : expr()
          }
          const body: Stmt[] = []
          for (;;) {
            while (peek()?.t === 'dot') next()
            const nb = peek()
            if (!nb) throw new ParseError('EVALUATE without END-EVALUATE', line)
            if (nb.t === 'word' && (nb.v === 'WHEN' || nb.v === 'END-EVALUATE')) break
            body.push(stmt())
          }
          branches.push({ match, other, body, line: wline })
        }
        if (!branches.length) throw new ParseError('EVALUATE needs at least one WHEN', line)
        return { k: 'evaluate', subject, branches, line, endLine: lastLine() }
      }
      case 'IF': {
        const c = cond()
        if (peek()?.v === 'THEN') next()
        const thenB: Stmt[] = []
        const elseB: Stmt[] = []
        let cur = thenB
        for (;;) {
          const n = peek()
          if (!n) throw new ParseError('IF without END-IF', line)
          if (n.t === 'word' && n.v === 'ELSE') {
            next()
            cur = elseB
            continue
          }
          if (n.t === 'word' && n.v === 'END-IF') {
            next()
            break
          }
          if (n.t === 'dot') throw new ParseError('Close the IF with END-IF before the period', n.line)
          cur.push(stmt())
        }
        return { k: 'if', cond: c, then: thenB, else: elseB, line, endLine: lastLine() }
      }
      default:
        throw new ParseError(`Unsupported statement ${t.v}`, line)
    }
  }

  const paragraphs: Paragraph[] = []
  while (p < toks.length) {
    const t = peek()
    if (t.t === 'word' && peek(1)?.t === 'dot' && !STMT_START.has(t.v) && !fieldNames.has(t.v)) {
      next()
      next()
      paragraphs.push({ name: t.v, line: t.line, body: [] })
      continue
    }
    if (t.t === 'dot') {
      next()
      continue
    }
    if (!paragraphs.length) paragraphs.push({ name: 'MAIN', line: t.line, body: [] })
    paragraphs[paragraphs.length - 1].body.push(stmt())
  }
  if (!paragraphs.length) throw new ParseError('PROCEDURE DIVISION is empty', procLine)

  const paraNames = new Set(paragraphs.map((x) => x.name))
  const inputs: string[] = []
  const walk = (ss: Stmt[]) => {
    for (const s of ss) {
      if (s.k === 'accept' && !inputs.includes(s.target)) inputs.push(s.target)
      if (s.k === 'perform' && !paraNames.has(s.para)) throw new ParseError(`Unknown paragraph ${s.para}`, s.line)
      if (s.k === 'goto' && !paraNames.has(s.para)) throw new ParseError(`Unknown paragraph ${s.para}`, s.line)
      if (s.k === 'if') {
        walk(s.then)
        walk(s.else)
      }
      if (s.k === 'evaluate') {
        for (const b of s.branches) walk(b.body)
      }
    }
  }
  paragraphs.forEach((x) => walk(x.body))
  return { id, fields, paragraphs, inputs, lines }
}

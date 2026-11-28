// COBOL AST -> readable, typed TypeScript.
// Every emitted line keeps a link to the COBOL line it came from so the
// workspace can show agents moving between old and new code.

import type { Cond, Expr, Program, Stmt } from './cobol'
import * as rt from './runtime'
import type { Inputs, RunResult } from './interpreter'

export interface GenLine {
  text: string
  src?: number
}

export interface Generated {
  fnName: string
  fileName: string
  ts: GenLine[]
  js: string
}

const RESERVED = new Set(
  'break case catch class const continue debugger default delete do else enum export extends false finally for function if import in instanceof new null return super switch this throw true try typeof var void while with yield let static implements interface package private protected public await out loops stopped input PIC para store fmt div cmp guard n num alpha rt'.split(' '),
)

export function camel(name: string): string {
  const parts = name.toLowerCase().split('-').filter(Boolean)
  let s = parts.map((p, i) => (i === 0 ? p : p[0].toUpperCase() + p.slice(1))).join('')
  if (/^\d/.test(s)) s = '_' + s
  if (RESERVED.has(s)) s += '_'
  return s
}

const pascal = (name: string) => {
  const c = camel(name).replace(/_$/, '')
  return c[0].toUpperCase() + c.slice(1)
}

export function generate(prog: Program, opts: { ts: boolean } = { ts: true }): GenLine[] {
  const T = opts.ts
  const lines: GenLine[] = []
  const pics = new Map(prog.fields.map((f) => [f.name, f.pic]))
  const v = (name: string) => camel(name)
  const fnName = camel(prog.id)
  const paraFn = (name: string) => camel(name.replace(/-PARA$/, '')).replace(/_$/, '') + 'Para'
  const emit = (text: string, depth: number, src?: number) => lines.push({ text: '  '.repeat(depth) + text, src })

  const prec = (e: Expr) => (e.k === 'bin' ? (e.op === '+' || e.op === '-' ? 1 : e.op === '*' ? 2 : 9) : 9)
  const ex = (e: Expr, inArith = false): string => {
    switch (e.k) {
      case 'num':
        return String(e.v)
      case 'str':
        return inArith ? `n(${JSON.stringify(e.v)})` : JSON.stringify(e.v)
      case 'var': {
        const pic = pics.get(e.name)!
        return inArith && pic.kind === 'alpha' ? `n(${v(e.name)})` : v(e.name)
      }
      case 'neg':
        return prec(e.e) < 9 ? `-(${ex(e.e, true)})` : `-${ex(e.e, true)}`
      case 'bin': {
        if (e.op === '/') return `div(${ex(e.a, true)}, ${ex(e.b, true)})`
        const p = prec(e)
        const l = ex(e.a, true)
        const r = ex(e.b, true)
        // keep the tree shape exactly: left assoc, so a right child of equal rank needs parens
        const L = prec(e.a) < p ? `(${l})` : l
        const R = prec(e.b) < p || (prec(e.b) === p && e.b.k === 'bin') ? `(${r})` : r
        return `${L} ${e.op} ${R}`
      }
    }
  }
  const cond = (c: Cond): string => {
    switch (c.k) {
      case 'cmp': {
        const op = c.op === '=' ? '===' : c.op === '<>' ? '!==' : c.op
        return `cmp(${ex(c.a)}, ${ex(c.b)}) ${op} 0`
      }
      case 'and':
        return `(${cond(c.a)} && ${cond(c.b)})`
      case 'or':
        return `(${cond(c.a)} || ${cond(c.b)})`
      case 'not':
        return `!(${cond(c.c)})`
    }
  }
  const cast = (name: string) => (T ? (pics.get(name)!.kind === 'alpha' ? ' as string' : ' as number') : '')
  const assign = (name: string, value: string) => `${v(name)} = store(${value}, PIC.${v(name)})${cast(name)}`
  const mayStop = (ss: Stmt[]): boolean => ss.some((s) => s.k === 'stop' || s.k === 'perform' || s.k === 'goto' || (s.k === 'if' && (mayStop(s.then) || mayStop(s.else))) || (s.k === 'evaluate' && s.branches.some((b) => mayStop(b.body))))

  const block = (ss: Stmt[], d: number) => {
    for (const s of ss) {
      switch (s.k) {
        case 'accept': {
          const dflt = pics.get(s.target)!.kind === 'alpha' ? "''" : '0'
          emit(assign(s.target, `input.${v(s.target)} ?? ${dflt}`), d, s.line)
          break
        }
        case 'move':
          emit(assign(s.target, ex(s.src)), d, s.line)
          break
        case 'arith': {
          const cur = pics.get(s.target)!.kind === 'alpha' ? `n(${v(s.target)})` : v(s.target)
          const val = prec(s.src) < 9 ? `(${ex(s.src, true)})` : ex(s.src, true)
          const e = s.op === 'add' ? `${cur} + ${val}` : s.op === 'subtract' ? `${cur} - ${val}` : s.op === 'multiply' ? `${cur} * ${val}` : `div(${cur}, ${val})`
          emit(assign(s.target, e), d, s.line)
          break
        }
        case 'compute':
          emit(assign(s.target, ex(s.e)), d, s.line)
          break
        case 'if':
          emit(`if (${cond(s.cond)}) {`, d, s.line)
          block(s.then, d + 1)
          if (s.else.length) {
            emit('} else {', d)
            block(s.else, d + 1)
          }
          emit('}', d, s.endLine)
          if (mayStop([s])) emit('if (stopped) return', d)
          break
        case 'goto':
          // GO TO is emitted as a thrown signal caught by the paragraph dispatcher
          emit(`gotoTarget = ${JSON.stringify(s.para)}`, d, s.line)
          emit('return', d, s.line)
          break
        case 'evaluate': {
          // Build an if/else if chain so each branch is clear and line-linked
          const isTrue = s.subject === 'TRUE'
          const sv = isTrue ? undefined : ex(s.subject as Expr)
          let first = true
          for (const b of s.branches) {
            if (b.other) {
              emit(first ? '{' : '} else {', d, b.line)
            } else {
              let test: string
              if (isTrue) {
                test = cond(b.match as Cond)
              } else {
                // compare subject to the WHEN value using cmp
                test = `cmp(${sv}, ${ex(b.match as Expr)}) === 0`
              }
              emit(first ? `if (${test}) {` : `} else if (${test}) {`, d, b.line)
            }
            block(b.body, d + 1)
            first = false
          }
          emit('}', d, s.endLine)
          if (mayStop([s])) emit('if (stopped) return', d)
          break
        }
        case 'display': {
          const parts = s.items.map((i) => (i.k === 'var' ? `fmt(${v(i.name)}, PIC.${v(i.name)})` : i.k === 'num' ? JSON.stringify(String(i.v)) : ex(i)))
          emit(`out.push(${parts.join(' + ')})`, d, s.line)
          break
        }
        case 'perform': {
          const call = `${paraFn(s.para)}()`
          if (s.until) {
            emit(`while (!(${cond(s.until)})) {`, d, s.line)
            emit('guard(loops)', d + 1)
            emit(call, d + 1, s.line)
            emit('if (stopped) return', d + 1)
            emit('}', d)
          } else if (s.times) {
            emit(`for (let i = 0, end = Math.trunc(n(${ex(s.times)})); i < end; i++) {`, d, s.line)
            emit('guard(loops)', d + 1)
            emit(call, d + 1, s.line)
            emit('if (stopped) return', d + 1)
            emit('}', d)
          } else {
            emit('guard(loops)', d, s.line)
            emit(call, d, s.line)
            emit('if (stopped) return', d)
          }
          break
        }
        case 'stop':
          emit('stopped = true', d, s.line)
          emit('return', d, s.line)
          break
      }
    }
  }

  const picExpr = (name: string) => {
    const p = pics.get(name)!
    return p.kind === 'alpha' ? `alpha(${p.len})` : `num(${p.int}, ${p.dec}${p.signed ? ', true' : ''})`
  }
  const initVal = (name: string) => {
    const f = prog.fields.find((x) => x.name === name)!
    if (f.value !== undefined) return typeof f.value === 'string' ? JSON.stringify(f.value) : String(f.value)
    return f.pic.kind === 'alpha' ? "''" : '0'
  }

  let d = 0
  if (T) {
    emit(`// ${prog.id} resurrected by Lazr. Each "// L<n>" tag points to the COBOL line it came from.`, 0)
    emit(`import { alpha, cmp, div, fmt, guard, n, num, store, type Pic } from './runtime'`, 0)
    emit('', 0)
  } else {
    emit('const { alpha, cmp, div, fmt, guard, n, num, store } = rt', 0)
  }
  emit('const PIC = {', 0)
  for (const f of prog.fields) emit(`${v(f.name)}: ${picExpr(f.name)},`, 1, f.line)
  emit(T ? '} satisfies Record<string, Pic>' : '}', 0)
  if (T) {
    emit('', 0)
    emit(`export interface ${pascal(prog.id)}Input {`, 0)
    for (const name of prog.inputs) emit(`${v(name)}?: ${pics.get(name)!.kind === 'alpha' ? 'string' : 'number'}`, 1)
    emit('}', 0)
    emit('', 0)
    emit(`export function ${fnName}(input: ${pascal(prog.id)}Input = {}): string[] {`, 0)
    d = 1
  }
  emit(T ? 'const out: string[] = []' : 'const out = __out', d)
  emit('const loops = { n: 0 }', d)
  emit('let stopped = false', d)
  emit('let gotoTarget = ""', d)
  for (const f of prog.fields) emit(`let ${v(f.name)} = store(${initVal(f.name)}, PIC.${v(f.name)})${cast(f.name)}`, d, f.line)
  for (const p of prog.paragraphs) {
    emit('', d)
    emit(`function ${paraFn(p.name)}()${T ? ': void' : ''} {`, d, p.line)
    block(p.body, d + 1)
    emit('}', d)
  }
  emit('', d)
  emit(`const paraList = [${prog.paragraphs.map((p) => `[${JSON.stringify(p.name)}, ${paraFn(p.name)}]${T ? ` as [string, () => void]` : ''}`).join(', ')}]`, d)
  emit('let paraIdx = 0', d)
  emit('while (paraIdx < paraList.length) {', d)
  emit('gotoTarget = ""', d + 1)
  emit('paraList[paraIdx][1]()', d + 1)
  emit('if (stopped) break', d + 1)
  emit('if (gotoTarget) {', d + 1)
  emit('const target = paraList.findIndex(p => p[0] === gotoTarget)', d + 2)
  emit('if (target < 0) break', d + 2)
  emit('paraIdx = target', d + 2)
  emit('} else {', d + 1)
  emit('paraIdx++', d + 2)
  emit('}', d + 1)
  emit('}', d)
  emit('return out', d)
  if (T) emit('}', 0)

  return lines.map((l) => (T && l.src ? { ...l, text: `${l.text}  // L${l.src}` } : l))
}

export function build(prog: Program): Generated {
  const fnName = camel(prog.id)
  return {
    fnName,
    fileName: `${fnName}.ts`,
    ts: generate(prog, { ts: true }),
    js: generate(prog, { ts: false })
      .map((l) => l.text)
      .join('\n'),
  }
}

/** Execute the generated code (JS twin of the TS file) with the shared runtime. */
export function runGenerated(js: string, prog: Program, inputs: Inputs): RunResult {
  const input: Record<string, number | string> = {}
  for (const name of prog.inputs) if (inputs[name] !== undefined) input[camel(name)] = inputs[name]
  const fn = new Function('rt', 'input', '__out', js) as (r: typeof rt, i: typeof input, o: string[]) => string[]
  // errors bubble up as CobolRuntimeError; output so far stays in outBox
  const outBox: string[] = []
  try {
    fn(rt, input, outBox)
    return { out: outBox }
  } catch (e) {
    if (e instanceof rt.CobolRuntimeError) return { out: outBox, error: e.code }
    throw e
  }
}

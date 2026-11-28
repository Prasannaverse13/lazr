// Reference interpreter: runs the legacy COBOL AST directly.
// This is the "ground truth" that generated TypeScript must match.

import type { Cond, Expr, Program, Stmt } from './cobol'
import { CobolRuntimeError, cmp, div, fmt, guard, n, store } from './runtime'

export type Inputs = Record<string, number | string>

export interface RunResult {
  out: string[]
  error?: string
}

class Stop {}
class GoTo { para: string; constructor(para: string) { this.para = para } }

export function interpret(prog: Program, inputs: Inputs = {}): RunResult {
  const pics = new Map(prog.fields.map((f) => [f.name, f.pic]))
  const mem = new Map<string, number | string>()
  for (const f of prog.fields) mem.set(f.name, store(f.value ?? (f.pic.kind === 'alpha' ? '' : 0), f.pic))
  const paras = new Map(prog.paragraphs.map((p) => [p.name, p]))
  const out: string[] = []
  const loops = { n: 0 }

  const ev = (e: Expr): number | string => {
    switch (e.k) {
      case 'num':
        return e.v
      case 'str':
        return e.v
      case 'var':
        return mem.get(e.name)!
      case 'neg':
        return -n(ev(e.e))
      case 'bin': {
        const a = n(ev(e.a))
        const b = n(ev(e.b))
        if (e.op === '+') return a + b
        if (e.op === '-') return a - b
        if (e.op === '*') return a * b
        return div(a, b)
      }
    }
  }
  const test = (c: Cond): boolean => {
    switch (c.k) {
      case 'cmp': {
        const r = cmp(ev(c.a), ev(c.b))
        if (c.op === '>') return r > 0
        if (c.op === '<') return r < 0
        if (c.op === '=') return r === 0
        if (c.op === '>=') return r >= 0
        if (c.op === '<=') return r <= 0
        return r !== 0
      }
      case 'and':
        return test(c.a) && test(c.b)
      case 'or':
        return test(c.a) || test(c.b)
      case 'not':
        return !test(c.c)
    }
  }
  const set = (name: string, v: number | string) => mem.set(name, store(v, pics.get(name)!))

  const exec = (ss: Stmt[]): void => {
    for (const s of ss) {
      switch (s.k) {
        case 'accept': {
          const pic = pics.get(s.target)!
          set(s.target, inputs[s.target] ?? (pic.kind === 'alpha' ? '' : 0))
          break
        }
        case 'move':
          set(s.target, ev(s.src))
          break
        case 'arith': {
          const cur = n(mem.get(s.target)!)
          const v = n(ev(s.src))
          if (s.op === 'add') set(s.target, cur + v)
          else if (s.op === 'subtract') set(s.target, cur - v)
          else if (s.op === 'multiply') set(s.target, cur * v)
          else set(s.target, div(cur, v))
          break
        }
        case 'compute':
          set(s.target, ev(s.e))
          break
        case 'if':
          exec(test(s.cond) ? s.then : s.else)
          break
        case 'evaluate': {
          const sv = s.subject === 'TRUE' ? undefined : ev(s.subject)
          let matched = false
          for (const b of s.branches) {
            if (matched) break
            if (b.other) {
              exec(b.body)
              matched = true
            } else if (s.subject === 'TRUE') {
              // WHEN carries a Cond
              if (test(b.match as Cond)) {
                exec(b.body)
                matched = true
              }
            } else {
              // WHEN carries an Expr value compared to subject
              if (cmp(sv!, ev(b.match as Expr)) === 0) {
                exec(b.body)
                matched = true
              }
            }
          }
          break
        }
        case 'goto':
          throw new GoTo(s.para)
        case 'display':
          out.push(s.items.map((i) => (i.k === 'var' ? fmt(mem.get(i.name)!, pics.get(i.name)!) : String(ev(i)))).join(''))
          break
        case 'perform': {
          const body = paras.get(s.para)!.body
          if (s.until) {
            while (!test(s.until)) {
              guard(loops)
              exec(body)
            }
          } else if (s.times) {
            const count = Math.trunc(n(ev(s.times)))
            for (let i = 0; i < count; i++) {
              guard(loops)
              exec(body)
            }
          } else {
            guard(loops)
            exec(body)
          }
          break
        }
        case 'stop':
          throw new Stop()
      }
    }
  }

  // paragraph dispatch with GO TO support: resume at the target paragraph index
  const paraList = prog.paragraphs
  try {
    let idx = 0
    while (idx < paraList.length) {
      try {
        exec(paraList[idx].body)
        idx++
      } catch (e) {
        if (e instanceof GoTo) {
          const target = paraList.findIndex((p) => p.name === e.para)
          if (target < 0) throw new Error(`Unknown paragraph ${e.para}`)
          idx = target
        } else {
          throw e
        }
      }
    }
  } catch (e) {
    if (e instanceof Stop) return { out }
    if (e instanceof CobolRuntimeError) return { out, error: e.code }
    throw e
  }
  return { out }
}

// Shared runtime used by the legacy interpreter AND by generated TypeScript.
// Keeping one runtime means the property tests check the translator, not two
// different number libraries.

export interface Pic {
  kind: 'num' | 'alpha'
  int: number
  dec: number
  signed: boolean
  len: number
}

export const LOOP_LIMIT = 10_000

export class CobolRuntimeError extends Error {
  code: string
  constructor(code: string) {
    super(code)
    this.code = code
  }
}

/** Store a value the way COBOL does: drop sign if unsigned, truncate decimals, truncate high digits. */
export function store(v: number | string, p: Pic): number | string {
  if (p.kind === 'alpha') return String(v).padEnd(p.len, ' ').slice(0, p.len)
  let n = typeof v === 'string' ? Number(v.trim()) : v
  if (!Number.isFinite(n)) n = 0
  if (!p.signed) n = Math.abs(n)
  const f = 10 ** p.dec
  let t = Math.trunc(n * f + Math.sign(n) * 1e-7)
  t = t % 10 ** (p.int + p.dec)
  const r = t / f
  return Object.is(r, -0) ? 0 : r
}

/** DISPLAY format: zero padded digits, a dot for implied decimals, leading minus when signed. */
export function fmt(v: number | string, p: Pic): string {
  if (p.kind === 'alpha') return String(v)
  const n = Number(v)
  const f = 10 ** p.dec
  const t = Math.round(Math.abs(n) * f)
  const digits = String(t).padStart(p.int + p.dec, '0')
  const body = p.dec > 0 ? `${digits.slice(0, digits.length - p.dec)}.${digits.slice(-p.dec)}` : digits
  return (p.signed && n < 0 ? '-' : '') + body
}

export function div(a: number, b: number): number {
  if (b === 0) throw new CobolRuntimeError('SIZE_ERROR')
  return a / b
}

export function cmp(a: number | string, b: number | string): number {
  if (typeof a === 'number' && typeof b === 'number') return a === b ? 0 : a < b ? -1 : 1
  const sa = String(a).trimEnd()
  const sb = String(b).trimEnd()
  return sa === sb ? 0 : sa < sb ? -1 : 1
}

export function guard(counter: { n: number }): void {
  counter.n++
  if (counter.n > LOOP_LIMIT) throw new CobolRuntimeError('LOOP_LIMIT')
}

export function n(v: number | string): number {
  if (typeof v === 'number') return v
  const x = Number(v.trim())
  return Number.isFinite(x) ? x : 0
}

export function num(int: number, dec: number, signed = false): Pic {
  return { kind: 'num', int, dec, signed, len: int + dec }
}

export function alpha(len: number): Pic {
  return { kind: 'alpha', int: 0, dec: 0, signed: false, len }
}

import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { parse, parsePic } from './cobol'
import { build, camel } from './generator'
import { interpret } from './interpreter'
import { compare, verify } from './equivalence'
import { fmt, store } from './runtime'
import { SAMPLES } from './samples'

describe('runtime', () => {
  it('truncates like COBOL', () => {
    const p = parsePic('9(3)V99', 1)
    expect(store(1234.567, p)).toBe(234.56)
    expect(store(-5, p)).toBe(5)
    expect(fmt(store(7.5, p), p)).toBe('007.50')
  })

  it('property: stored values always fit their PIC', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 9 }), fc.integer({ min: 0, max: 4 }), fc.double({ min: -1e9, max: 1e9, noNaN: true }), (int, dec, v) => {
        const p = parsePic(`9(${int})${dec ? `V9(${dec})` : ''}`, 1)
        const s = store(v, p) as number
        return s >= 0 && s < 10 ** int && fmt(s, p).replace('.', '').length === int + dec
      }),
    )
  })
})

describe('parser', () => {
  it('parses every sample', () => {
    for (const s of SAMPLES) expect(parse(s.source).paragraphs.length).toBeGreaterThan(0)
  })

  it('reports the line of an unknown field', () => {
    const src = SAMPLES[0].source.replace('ACCEPT HOURLY-RATE.', 'ACCEPT HOURLY-RAT.')
    expect(() => parse(src)).toThrow(/Line 15: Unknown field HOURLY-RAT/)
  })

  it('camel cases names safely', () => {
    expect(camel('HOURS-WORKED')).toBe('hoursWorked')
    expect(camel('RETURN')).toBe('return_')
  })
})

describe('payroll', () => {
  const prog = parse(SAMPLES[0].source)
  it('pays overtime', () => {
    expect(interpret(prog, { 'HOURS-WORKED': 45, 'HOURLY-RATE': 20 }).out).toEqual(['GROSS 000950.00', 'TAX   00114.00', 'NET   000836.00'])
  })
})

describe('equivalence (property based)', () => {
  for (const s of SAMPLES) {
    it(`${s.file}: generated TypeScript matches COBOL on random inputs`, () => {
      const prog = parse(s.source)
      const v = verify(prog, build(prog).js, 500, 42)
      if (!v.passed) console.error(v.counterexample)
      expect(v.passed).toBe(true)
    })
  }

  it('catches a translation bug (mutation test)', () => {
    const prog = parse(SAMPLES[0].source)
    const broken = build(prog).js.replace('cmp(hoursWorked, 40) > 0', 'cmp(hoursWorked, 40) >= 0').replace('* 1.5', '* 1.25')
    expect(broken).not.toBe(build(prog).js)
    const v = verify(prog, broken, 500, 7)
    expect(v.passed).toBe(false)
    expect(v.counterexample?.same).toBe(false)
  })

  it('agrees on runtime errors like loop limits', () => {
    const src = `       IDENTIFICATION DIVISION.
       PROGRAM-ID. SPIN.
       DATA DIVISION.
       WORKING-STORAGE SECTION.
       01 X PIC 9(3) VALUE 0.
       PROCEDURE DIVISION.
       A-PARA.
           PERFORM B-PARA UNTIL X > 5.
           STOP RUN.
       B-PARA.
           MOVE 1 TO X.
`
    const prog = parse(src)
    const r = compare(prog, build(prog).js, {})
    expect(r.legacy.error).toBe('LOOP_LIMIT')
    expect(r.same).toBe(true)
  })
})

describe('agent plan', () => {
  for (const s of SAMPLES) {
    it(`${s.file}: every modern line is written, reviewed after it exists, and Warden runs last`, async () => {
      const { makePlan } = await import('./plan')
      const prog = parse(s.source)
      const g = build(prog)
      const plan = makePlan(prog, g.ts, g.fnName)
      const writes = plan.steps.filter((x) => x.kind === 'write')
      expect(new Set(writes.map((w) => w.line)).size).toBe(g.ts.length)
      for (const r of plan.steps.filter((x) => x.kind === 'review')) {
        const w = writes.find((x) => x.line === r.line)!
        expect(r.start).toBeGreaterThanOrEqual(w.start + w.dur)
      }
      const run = plan.steps.find((x) => x.kind === 'run')!
      expect(Math.max(...plan.steps.filter((x) => x.kind !== 'run').map((x) => x.start + x.dur))).toBeLessThanOrEqual(run.start)
      expect(plan.agents.length).toBeGreaterThanOrEqual(5)
    })
  }
})

describe('golden export', () => {
  it('generated code replays every recorded COBOL case', async () => {
    const { golden } = await import('./equivalence')
    for (const s of SAMPLES) {
      const prog = parse(s.source)
      const g = build(prog)
      for (const c of golden(prog, 100, 11)) {
        const back: Record<string, number | string> = {}
        for (const name of prog.inputs) back[name] = c.input[camel(name)]
        const r = compare(prog, g.js, back)
        expect(r.modern.out).toEqual(c.output)
        expect(r.modern.error).toBe(c.error)
      }
    }
  })
})

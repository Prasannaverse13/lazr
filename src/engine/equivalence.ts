// Property based equivalence: for any input, the legacy program and the
// resurrected TypeScript must print the same lines and fail the same way.

import fc from 'fast-check'
import type { Program } from './cobol'
import { camel, runGenerated } from './generator'
import { interpret, type Inputs, type RunResult } from './interpreter'

export interface Sample {
  inputs: Inputs
  legacy: RunResult
  modern: RunResult
  same: boolean
}

export interface Verdict {
  passed: boolean
  runs: number
  seed: number
  counterexample?: Sample
  samples: Sample[]
  ms: number
}

export function inputArbitrary(prog: Program): fc.Arbitrary<Inputs> {
  const shape: Record<string, fc.Arbitrary<number | string>> = {}
  for (const name of prog.inputs) {
    const pic = prog.fields.find((f) => f.name === name)!.pic
    if (pic.kind === 'alpha') {
      shape[name] = fc.string({ maxLength: pic.len + 3 })
    } else {
      const scale = 10 ** pic.dec
      const max = 10 ** pic.int * scale - 1
      // mostly in range, sometimes over the PIC width or negative to probe truncation
      const inRange = fc.integer({ min: pic.signed ? -max : 0, max }).map((x) => x / scale)
      const edge = fc.constantFrom(0, 1, max / scale, -1, (max + 1) / scale, 0.005)
      const wild = fc.integer({ min: -max * 10, max: max * 10 }).map((x) => x / scale)
      shape[name] = fc.oneof({ arbitrary: inRange, weight: 6 }, { arbitrary: edge, weight: 2 }, { arbitrary: wild, weight: 2 })
    }
  }
  return fc.record(shape) as fc.Arbitrary<Inputs>
}

const same = (a: RunResult, b: RunResult) => a.error === b.error && a.out.length === b.out.length && a.out.every((l, i) => l === b.out[i])

export function compare(prog: Program, js: string, inputs: Inputs): Sample {
  const legacy = interpret(prog, inputs)
  const modern = runGenerated(js, prog, inputs)
  return { inputs, legacy, modern, same: same(legacy, modern) }
}

export function verify(prog: Program, js: string, numRuns = 300, seed = Date.now() % 100000): Verdict {
  const t0 = performance.now()
  const details = fc.check(
    fc.property(inputArbitrary(prog), (inputs) => compare(prog, js, inputs).same),
    { numRuns, seed },
  )
  const samples = fc.sample(inputArbitrary(prog), { numRuns: 5, seed }).map((i) => compare(prog, js, i))
  const ce = details.failed && details.counterexample ? compare(prog, js, details.counterexample[0]) : undefined
  return { passed: !details.failed, runs: details.numRuns, seed, counterexample: ce, samples, ms: Math.round(performance.now() - t0) }
}

export interface GoldenCase {
  input: Record<string, number | string>
  output: string[]
  error?: string
}

/** Record real COBOL runs so teams can keep the proof in their own CI. */
export function golden(prog: Program, count = 200, seed = 2026): GoldenCase[] {
  return fc.sample(inputArbitrary(prog), { numRuns: count, seed }).map((inputs) => {
    const r = interpret(prog, inputs)
    const input: Record<string, number | string> = {}
    for (const [k, v] of Object.entries(inputs)) input[camel(k)] = v
    return r.error ? { input, output: r.out, error: r.error } : { input, output: r.out }
  })
}

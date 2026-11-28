# Design: COBOL engine

## Overview
```
.cbl text ──parse()──▶ Program AST ──interpret()──▶ legacy output
                              │
                              └─generate()──▶ TypeScript (+ JS twin) ──runGenerated()──▶ modern output
```

## Components
| File | Role |
|---|---|
| `runtime.ts` | `store`, `fmt`, `cmp`, `div`, `guard`, `n`. The single home of COBOL number rules. |
| `cobol.ts` | Line based data division reader plus a token stream and recursive descent parser for the procedure division. |
| `interpreter.ts` | Tree walking reference runner. `STOP RUN` is an internal exception. |
| `generator.ts` | Emits `GenLine { text, src }`. TS and JS twins come from the same emitter with a `ts` flag so they cannot drift. |

## Key decisions
- **Shared runtime.** The proof checks the translator, not two number libraries.
- **Tree shaped expressions.** The emitter adds parentheses only where precedence needs it but never reorders operands, so IEEE results match bit for bit.
- **Stop flag, not exceptions, in generated code.** Readable for humans; after each PERFORM or IF that can stop we emit `if (stopped) return`.
- **JS twin runs with `new Function`.** Only our own emitter output is executed; user text is never evaluated.

## Error handling
`ParseError(line)` drives the red line in the legacy panel. Runtime errors are `CobolRuntimeError(code)` and are compared like output.

## Testing strategy
Unit tests for PIC rules and parser errors, property tests for store bounds, and the equivalence property in the `equivalence-proof` spec.

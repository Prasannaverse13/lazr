---
inclusion: always
---

# Tech stack

- Vite + React 19 + TypeScript (strict). No UI kit. Plain CSS in `src/index.css`.
- `fast-check` for property based tests. `vitest` as runner.
- Hash routing (`#/` landing, `#/app` workspace) so the build is a static site.

## Layout
- `src/engine/` pure logic, no React. Must stay testable in Node.
  - `cobol.ts` parser, `interpreter.ts` reference runner, `generator.ts` TS emitter,
    `runtime.ts` shared COBOL semantics, `equivalence.ts` proof, `plan.ts` agent timeline.
- `src/components/` UI only. Components read engine output, never re parse.

## Rules
- Any change in `src/engine/` needs `npm test` green, including the mutation test.
- Generated code and interpreter must share `runtime.ts`. Never copy a number rule into one side only.
- Keep the bundle small. Ask before adding a dependency.

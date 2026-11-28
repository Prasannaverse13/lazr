# Lazr · Old code. New life.

Lazr is a crew of AI agents that rebuilds COBOL as typed TypeScript **while you watch**, then **proves** the new code prints exactly what the old code printed.

Built for **Kiroween 2026**, category **Resurrection**.

## What you see
- **Digger** (orange) reads the COBOL line by line.
- **Scribes** (violet) port paragraphs in parallel. Every TypeScript line ends with `// L<n>`, a link to its COBOL line.
- **Keeper** (pink) reviews each line once it lands.
- **Seer** (sky) writes plain notes on what each paragraph does. Optional Seer AI uses your own Anthropic key.
- **Warden** (green) drafts a `fast-check` property test, then throws 300 random inputs at both programs. If anything differs you get the smallest failing input.

Every agent has a live cursor. A bottom bar shows agents, lines written, a scrubber, Tour, speed and sound.

## Supported COBOL
`WORKING-STORAGE` items `01/05/77` with `PIC 9`, `S9`, `V9`, `X`, `VALUE`, `ZERO`, `SPACES`.
Statements: `ACCEPT`, `MOVE`, `ADD … TO`, `SUBTRACT … FROM`, `MULTIPLY … BY`, `DIVIDE … INTO`, `COMPUTE`, `IF / ELSE / END-IF` with `AND`, `OR`, `NOT`, `GREATER THAN`, `LESS THAN`, `EQUAL TO`, `DISPLAY`, `PERFORM`, `PERFORM … n TIMES`, `PERFORM … UNTIL`, `STOP RUN`.
Rules honoured: decimal truncation, high digit truncation, unsigned fields drop the sign, paragraph fall through, `SIZE_ERROR` on divide by zero, `LOOP_LIMIT` on runaway loops.

## Run it
```bash
npm install
npm run dev      # http://localhost:5173
npm test         # parser, runtime, equivalence and mutation tests
npm run build    # static site in dist/
```
Deploy `dist/` to any static host (Vercel, Netlify, Amplify, GitHub Pages). No server needed.

## How the proof works
```
.cbl ─parse─▶ AST ─interpret()──────────────▶ legacy output ┐
                 └─generate()─▶ TS + JS twin ─runGenerated()─▶ modern output ┴─ fast-check compares
```
Both sides share `src/engine/runtime.ts`, so the test checks the translation, not two number libraries. A mutation test flips one comparison and one constant in the generated code and the property must fail.

## Project layout
```
src/engine/       parser, interpreter, generator, runtime, equivalence, agent plan, samples, tests
src/components/   landing page, workspace, cursors, control bar, tour, sound, Seer AI
.kiro/            steering, specs, hooks, custom agents, MCP config, power
docs/             Kiro write up, submission kit, Crew bonus plan
```

## Kiro
See [docs/KIRO.md](docs/KIRO.md). The `.kiro` folder is part of the submission and must stay out of `.gitignore`.

## License
MIT

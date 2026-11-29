# Lazr · Old code. New life.

**Lazr is a crew of AI agents that rebuilds COBOL as typed TypeScript while you watch, then proves the new code behaves exactly like the old code.**

Built for **Kiroween 2026** in the **Resurrection** category. Built with [Kiro](https://kiro.dev): specs, steering, hooks, custom agents, MCP and a power all live in the [`.kiro`](.kiro) folder.

> Banks, insurers and governments still run billions of lines of COBOL. Nobody wants to touch it because nobody can prove a rewrite is safe. Lazr gives you the rewrite and the proof in one run.

---

## Table of contents
1. [What you see](#what-you-see)
2. [Meet the crew](#meet-the-crew)
3. [Architecture](#architecture)
4. [How the proof works](#how-the-proof-works)
5. [Integrations](#integrations)
6. [How Kiro was used](#how-kiro-was-used)
7. [Supported COBOL](#supported-cobol)
8. [Samples](#samples)
9. [Run it](#run-it)
10. [Deploy](#deploy)
11. [Project layout](#project-layout)
12. [Tests](#tests)
13. [Roadmap](#roadmap)
14. [License](#license)

---

## What you see

Lazr has two screens. Both use one dark night theme.

**Chief and the bots.** Upload a file to Chief. He reads it and posts a briefing and assignments in the group chat. Then the crew starts. Open any bot to ask it something specific, for example Digger what are the fields.

**Landing page** (`#/`)
- A hero headline with five live cursors that move around while the crew "types" it.
- A real preview of the workspace running a COBOL program.
- Sections for the crew, the proof and the Kiro build.

**Crew app** (`#/app`)
- A chat style feed. Drop a `.cbl` file or pick a sample and the crew starts.
- A roster of avatars. Each agent has an animated face and a status.
- A live computer panel. You see the COBOL on one side and the TypeScript on the other.
- Every agent has its own live cursor. Panels scroll by themselves to follow the work.
- Chat messages tell you what each agent is doing as it happens.
- A proof card shows the property test result. A ship card lets you download the TypeScript, the test file and a golden file of recorded cases.
- A control bar lets you pause, scrub the timeline, change speed, take a tour and turn sound on or off.

## Meet the crew

| Agent | Role | What it does |
|---|---|---|
| **Chief** (gold) | Manager | Takes your file first. Reads it and posts a briefing in the crew chat. Then hands out the work. |
| **Digger** (orange) | Reader | Reads the COBOL line by line and splits it into paragraphs. |
| **Scribes** (violet) | Writers | Up to four Scribes port paragraphs in parallel. Every TypeScript line ends with `// L<n>`, a link to its COBOL line. |
| **Keeper** (pink) | Reviewer | Reviews each line after it lands. |
| **Seer** (sky) | Explainer | Writes plain notes on what each paragraph does. With an OpenAI key on the server Seer also writes a plain summary and answers free questions. |
| **Warden** (green) | Prover | Writes a `fast-check` property test and throws random inputs at both programs. If anything differs you get the smallest failing input. |

## Architecture

```mermaid
flowchart TB
    subgraph UI["Browser UI  (React 19 + Vite, plain CSS, hash routing)"]
        Landing["Landing page  #/"]
        CrewApp["Crew app  #/app"]
        Workspace["Workspace + live cursors"]
        Controls["Control bar, Tour, Sound"]
    end

    subgraph Engine["Engine  (pure TypeScript, no server)"]
        Parser["cobol.ts<br/>parser + validator"]
        Interp["interpreter.ts<br/>reference runner"]
        Gen["generator.ts<br/>TS + JS emitter"]
        Runtime["runtime.ts<br/>PIC rules, SIZE_ERROR, LOOP_LIMIT"]
        Equiv["equivalence.ts<br/>fast-check compare + golden"]
        Plan["plan.ts<br/>agent timeline"]
        Samples["samples.ts"]
    end

    subgraph Crew["Agent crew"]
        Chief
        Digger
        Scribes
        Keeper
        Seer
        Warden
    end

    subgraph Ext["Optional and external"]
        OpenAI["OpenAI API<br/>called only from /api/seer"]
        SeerFn["/api/seer<br/>serverless function, key stays on the server"]
        Store["localStorage<br/>saved runs"]
        Vercel["Static hosting<br/>Vercel / Netlify / Pages"]
    end

    subgraph Kiro[".kiro folder"]
        Specs["Specs"]
        Steering["Steering"]
        Hooks["Hooks"]
        Agents["Custom agents"]
        MCP["MCP + Power"]
    end

    CrewApp --> Workspace
    Landing --> Workspace
    Workspace --> Controls
    Workspace --> Plan
    Plan --> Crew
    Parser --> Interp
    Parser --> Gen
    Gen --> Runtime
    Interp --> Runtime
    Interp --> Equiv
    Gen --> Equiv
    Samples --> Parser
    CrewApp --> Parser
    Plan --> Gen
    Warden --> Equiv
    Seer -.optional.-> SeerFn
    SeerFn --> OpenAI
    CrewApp --> Store
    UI --> Vercel
    Kiro -.guides the build of.-> Engine
```

### Data flow

```mermaid
sequenceDiagram
    participant U as You
    participant A as Crew app
    participant P as Parser
    participant G as Generator
    participant S as Agent plan
    participant W as Warden
    U->>A: Drop a .cbl file or pick a sample
    A->>P: parse(source)
    P-->>A: AST (or a ParseError with the line)
    A->>G: generate(AST)
    G-->>A: TypeScript + JS twin with // L<n> links
    A->>S: makePlan(AST, TypeScript)
    S-->>A: one clock, steps and milestones
    A-->>U: cursors move, code is typed, chat updates
    A->>W: verify(AST, JS, 300 runs)
    W-->>U: Proven equal, or the smallest failing input
```

### Key design choices
- **No server needed for the core.** Parsing, writing and proving run in the browser. The one small server function (`api/seer.ts`) exists only for the optional Seer AI.
- **One shared runtime.** The interpreter and the generated code both import `runtime.ts`, so the test checks the translation and not two number libraries.
- **One clock.** The agent plan is a list of steps on a single timeline. Cursors, scrolling, chat and the scrubber all read from that one clock, so the show is always in sync and you can scrub it.
- **Cursors from the DOM.** Each cursor is positioned from `.mark` spans in the rendered code, so it always lands on the real line.

## How the proof works

```
.cbl ─parse─▶ AST ─interpret()──────────────▶ legacy output ┐
                 └─generate()─▶ TS + JS twin ─runGenerated()─▶ modern output ┴─ fast-check compares
```

1. The parser turns COBOL into a typed AST.
2. The **reference interpreter** runs the AST directly and follows COBOL rules.
3. The **generator** emits TypeScript (for you) and a JavaScript twin (for the test).
4. **fast-check** makes random inputs that fit each field's `PIC` and runs both sides.
5. If the outputs or the runtime errors differ the test fails and shrinks to the smallest input.
6. A **mutation test** flips one comparison and one constant in the generated code. The property must fail, which proves the test can catch real bugs.
7. A **golden export** records 200 COBOL cases. The generated Vitest file replays them so the proof ships with the code.

COBOL rules honoured: decimal truncation, high digit truncation, unsigned fields drop the sign, paragraph fall through, `SIZE_ERROR` on divide by zero, `LOOP_LIMIT` on runaway loops.

## Integrations

| Integration | How Lazr uses it |
|---|---|
| **Kiro** | The whole project was built with Kiro specs, steering, hooks, custom agents, MCP and a power. See below. |
| **fast-check** | Property based tests for the PIC runtime and for COBOL versus TypeScript equivalence. |
| **Vitest** | Runs 17 tests: runtime, parser, payroll, equivalence, mutation, agent plan and golden replay. |
| **Vite + React 19 + TypeScript (strict)** | The browser app and the build. |
| **OpenAI API (optional)** | Seer writes a plain summary and answers free questions. The call goes through `api/seer.ts` so the key lives only in a server environment variable. It is never in the browser or in GitHub. Without a key Seer uses rule based notes and everything still works. Set `OPENAI_API_KEY` and optionally `OPENAI_MODEL`. |
| **localStorage** | Saves your runs in the crew app. No account. Sign out clears it. |
| **Static hosting** | Deploy `dist/` to Vercel, Netlify, Amplify or GitHub Pages. |
| **oxlint** | Fast linting (`npm run lint`). |
| **Kiro MCP config** | `.kiro/settings/mcp.json` and the `cobol-resurrection` power wire Kiro to the COBOL port workflow. |

## How Kiro was used

Everything is in the [`.kiro`](.kiro) folder and is part of the submission. More detail is in [docs/KIRO.md](docs/KIRO.md).

| Kiro feature | What we put there |
|---|---|
| **Specs** | `cobol-engine`, `agent-crew` and `equivalence-proof`. Each has requirements, design and tasks. Task 8 (`EVALUATE` and `GO TO`) was built by Kiro from the spec and kept the tests green. |
| **Steering** | `product.md`, `tech.md`, `cobol-rules.md`, `ui.md`. They tell Kiro the product goal, the stack, the COBOL rules and the UI style. |
| **Hooks** | Run the engine tests on save, guard the shared runtime, require a proof for every new sample, typecheck the UI and run a wrap up check when the agent stops. |
| **Custom agents** | `digger`, `scribe`, `keeper`, `seer` and `warden`. The same crew you see in the app. |
| **MCP + power** | `.kiro/settings/mcp.json` and the `cobol-resurrection` power with a `port-paragraph` skill. |

Lazr also has a second, separate repo that is a Kiro crew app (Lazr Night Shift). See [docs/CREW.md](docs/CREW.md).

## Supported COBOL

**Data division:** `WORKING-STORAGE` items `01`, `05`, `77` with `PIC 9`, `S9`, `V9`, `X`, `VALUE`, `ZERO`, `SPACES`.

**Statements:**
- `ACCEPT`, `DISPLAY`, `MOVE`
- `ADD … TO`, `SUBTRACT … FROM`, `MULTIPLY … BY`, `DIVIDE … INTO`, `COMPUTE`
- `IF / ELSE / END-IF` with `AND`, `OR`, `NOT`, `GREATER THAN`, `LESS THAN`, `EQUAL TO`
- `EVALUATE subject` and `EVALUATE TRUE` with `WHEN` and `WHEN OTHER` (first match wins, no fall through)
- `GO TO paragraph`
- `PERFORM`, `PERFORM … n TIMES`, `PERFORM … UNTIL`
- `STOP RUN`

**Not yet:** `OCCURS` tables (see roadmap).

## Samples

| Sample | Shows |
|---|---|
| `PAYROLL.cbl` | Overtime pay, decimals, `IF / ELSE`. |
| `INTEREST.cbl` | Loops with `PERFORM UNTIL` and rounding rules. |
| `INVOICE.cbl` | Totals, tax and conditions. |
| `GRADER.cbl` | `EVALUATE TRUE` with range `WHEN` branches and `GO TO`. |

Every sample has a property test and a golden file.

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # parser, runtime, equivalence, mutation and agent plan tests
npm run build    # type check and static site in dist/
```

Use Chrome or Edge to open `http://localhost:5173`. Open `#/app` for the crew app.

## Turn on Seer AI (optional)

```bash
cp .env.example .env     # then put your key in .env
```

- Name it `OPENAI_API_KEY`. Never use a `VITE_` prefix. A `VITE_` name is shipped to every visitor.
- `.env` is in `.gitignore`. Do not commit it.
- On Vercel add the same variable in Project Settings > Environment Variables and redeploy.
- The function only answers requests from its own site, limits input size and limits calls per visitor per hour (`SEER_MAX_PER_HOUR`).

## Deploy

```bash
npx vercel --prod
```

The site is static plus one function in `api/`. Vercel runs both. Without `OPENAI_API_KEY` everything works and Seer stays rule based.

## Project layout

```
src/engine/       parser, interpreter, generator, runtime, equivalence, agent plan, samples, tests
src/components/   landing page, hero title, workspace, cursors, control bar, tour, sound, Seer AI
src/app/          crew app: chat feed, Chief, roster, avatars, computer panel, saved runs
api/              seer.ts serverless function for the optional OpenAI call
.kiro/            steering, specs, hooks, custom agents, MCP config, power
docs/             Kiro write up, submission kit, Crew bonus plan
```

## Tests

17 tests, all green:
- runtime: PIC truncation and a property that stored values always fit their PIC
- parser: every sample parses, errors report the line, safe name casing
- payroll: overtime
- equivalence (property based): PAYROLL, INTEREST, INVOICE, GRADER, mutation test, runtime error agreement
- agent plan: every modern line is written, reviewed after it exists, and Warden runs last
- golden export: generated code replays every recorded COBOL case

## Roadmap
- `OCCURS` tables (spec task 9)
- `COPY` books and file `READ` / `WRITE`
- Export a ready to run npm package with the proof included
- AI help for every agent, not only Seer

## License

MIT. See [LICENSE](LICENSE).

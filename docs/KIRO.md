# How we used Kiro

> Draft. Update every section with what really happened in your Kiro sessions before you submit. Judges read this closely.

## Surfaces
- **Kiro IDE** for spec driven work on the engine and UI.
- **Kiro CLI** in headless mode to run the Warden agent over all samples. _(fill in if used)_
- **Kiro Crew** for the nightly proof bot. See `docs/CREW.md`. _(separate repo)_

## Specs vs vibe coding
Three specs in `.kiro/specs/`:
- `cobol-engine` parser, interpreter and emitter
- `agent-crew` the visible multi agent timeline
- `equivalence-proof` property based proof

Spec first mattered most for the engine. Writing acceptance criteria such as "unsigned fields drop the sign" before code meant the property tests had a clear target. The UI polish was faster in vibe mode once the spec fixed the data contract (`Step`, `.mark` spans).

## Steering
- `product.md` and `tech.md` are always on.
- `cobol-rules.md` loads only for `src/engine/**`. This kept COBOL rules out of UI chats and stopped the agent from adding number logic outside `runtime.ts`.
- `ui.md` loads for components and CSS and pins the agent colors.

## Hooks
| Hook | Trigger | What it automates |
|---|---|---|
| Prove the engine on save | PostFileSave `src/engine/*.ts` | Runs all property tests, including the mutation test |
| New sample needs proof | PostFileSave `samples.ts` | Agent checks the new program is supported and covered |
| Typecheck UI | PostFileSave components | `tsc -b` |
| Guard the shared runtime | PreToolUse write | Agent explains any change to COBOL number rules |
| Wrap up check | Stop | Ticks spec tasks and updates this file |

## Custom agents
`.kiro/agents/` holds Digger, Scribe, Keeper, Seer and Warden. The same crew the product shows also built the product: Digger maps a sample, Scribe ports, Keeper reviews, Warden runs `vitest`. Shell access is scoped by `permissions` to test and type check commands.

## MCP
`.kiro/settings/mcp.json` adds the fetch server so Digger and Seer can read COBOL references and Kiro docs while working.

## Property based testing
- `store` always fits its PIC (random PIC sizes and doubles).
- For every sample, generated TypeScript equals the COBOL run on 500 random inputs with edges and out of range values.
- Mutation test proves the property fails on a planted bug.

Issues it caught while building: _(fill in real ones, for example float drift before the shared runtime, negative input on unsigned PIC, ELSE branch with STOP RUN)_

## Powers
`.kiro/powers/cobol-resurrection` packages COBOL know how and a `port-paragraph` skill that activates on words like COBOL, PIC and mainframe.

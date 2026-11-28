---
name: port-paragraph
description: Port one COBOL paragraph to TypeScript the Lazr way, with line links and a property test.
---

1. Read the paragraph and list fields it reads and writes with their PIC.
2. Emit one `function <name>Para(): void` using only helpers from `runtime.ts`.
3. End each statement with `// L<n>`.
4. After any PERFORM or IF that may stop, emit `if (stopped) return`.
5. Add or extend a fast-check property comparing `interpret()` with `runGenerated()`.
6. Run `npx vitest run`. Do not finish while it is red.

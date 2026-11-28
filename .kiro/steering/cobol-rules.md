---
inclusion: fileMatch
fileMatchPattern: ["src/engine/**/*.ts"]
---

# COBOL semantics we honour

- `PIC 9(n)V9(m)`: store truncates extra decimals (no rounding) and drops high order digits past `n`.
- Unsigned fields (`9`) drop the sign. Signed fields use a leading `S`.
- `PIC X(n)`: pad with spaces or cut to `n`. Comparisons ignore trailing spaces.
- Paragraphs fall through in order until `STOP RUN`. `PERFORM X` runs only X.
- `PERFORM X UNTIL c` tests before each run. `PERFORM X n TIMES` runs `n` times.
- `DISPLAY a b` concatenates with no separator. Numbers print zero padded with a dot for implied decimals.
- Division by zero is `SIZE_ERROR`. Runaway loops stop at `LOOP_LIMIT` (10 000).

When you add a statement:
1. Parse it in `cobol.ts` with a clear `ParseError` that names the line.
2. Run it in `interpreter.ts`.
3. Emit it in `generator.ts` with a `src` line link.
4. Add a sample or test so the property test covers it.

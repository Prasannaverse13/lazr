# Design: Equivalence proof

- `inputArbitrary(program)` builds a `fc.record` keyed by COBOL field name.
  - Numeric: `oneof(inRange ×6, edges ×2, wild ×2)`. Edges include 0, 1, max, one over max, minus one and 0.005 to hit truncation.
  - Alpha: strings up to `len + 3` to probe padding and cutting.
- `compare()` runs `interpret()` and `runGenerated()` and checks `error` and every output line.
- `verify()` calls `fc.check` with a seed, so any failure can be replayed exactly, and samples five inputs for the table.
- The generated test file mirrors this so teams can keep the proof in CI.

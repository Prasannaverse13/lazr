---
inclusion: fileMatch
fileMatchPattern: ["src/components/**/*.tsx", "src/index.css"]
---

# UI rules

- White canvas, near black ink (`#0c0c0e`), soft gray panels, 14px radius, generous space.
- Agent colors are fixed: Digger orange, Scribes violet, Keeper pink, Seer sky, Warden green. Never reuse them for anything else.
- Cursors are the hero. Panels must render every line so cursors can land on real DOM nodes (`[data-panel][data-line] .mark`).
- Keyboard first: Space play or pause, R restart, 1 2 4 speed, Ctrl Enter raise while editing.
- Respect `prefers-reduced-motion`.

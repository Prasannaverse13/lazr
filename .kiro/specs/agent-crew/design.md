# Design: Agent crew

## Timeline, not threads
`makePlan(program, generatedLines)` returns a list of `Step { agent, kind, panel, line, start, dur, say }`. The workspace owns one clock `t`. Everything visible is a pure function of `t`, which makes scrubbing and replay free.

## Scheduling rules
- Digger: `start = previous end`, `dur = 220 + 5 × chars`.
- Groups: header, each paragraph function, footer. The free Scribe with the earliest end takes the next group, but not before Digger has read the source line the group depends on.
- Keeper: queue ordered by write end + 120 ms.
- Seer: study the paragraph while Digger reads it, then type a note.
- Warden: type the test file once fields are known, then a `run` step after everything else. At the end of `run` the real `verify()` executes.

## Cursor placement
Each line renders `<span class="txt">{done}<span class="mark"/>{rest}</span>`. In a layout effect we read the `.mark` rect relative to the grid and move the cursor with a CSS transform (160 ms linear). If an agent works on a hidden tab, its cursor parks on that tab button.

## Sound
WebAudio triangle blips when a Scribe starts a line. Pitch rises with how many Scribes type at once.

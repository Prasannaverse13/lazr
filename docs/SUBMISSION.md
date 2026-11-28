# Kiroween submission kit

## Category
**Resurrection.** Lazr revives COBOL, a 1959 language that still runs payroll, banks and airlines, using modern agents and property based testing.

## Bonus prizes to tick
- Best Startup Project: founder confirmation, LinkedIn, Lazr site URL
- Best Kiro Crew App: separate repo, see CREW.md
- Best Demo: automatic
- Social Blitz: post link
- Bonus Blog: blog link

## Text description
Lazr is a crew of AI agents that rebuilds COBOL as typed TypeScript while you watch, then proves nothing changed. Digger reads the old code, Scribes port paragraphs in parallel, Keeper reviews each line, Seer explains the logic and Warden runs property based tests that compare the old and new program on hundreds of random inputs. Every agent has a live cursor, every new line links back to its COBOL line, and if anything drifts you get the smallest input that breaks it. It runs fully in the browser.

## Demo video plan (under 3 minutes)
| Time | Show |
|---|---|
| 0:00 | Hook: "This COBOL still pays people. Nobody wants to touch it." Show PAYROLL.cbl. |
| 0:15 | Press Raise it. Six cursors move at once. Call out each agent by color. |
| 0:50 | Scrub back, point at a `// L17` link and the matching COBOL line. |
| 1:10 | Warden proves it: 300 inputs, seed, sample table. Type your own input, run both. |
| 1:35 | Break it: edit your own program to a case the engine flags, show the clear parse error. Then show the mutation test in the terminal failing on a planted bug. |
| 2:00 | Kiro: specs, steering, hooks firing on save, the five custom agents. |
| 2:35 | Close on the landing page: "Old code. New life." |

## Social Blitz post
Must start with the hashtag and say your favorite thing about Kiro.

> #KiroweenHackathon26 My favorite thing about Kiro: hooks that rerun property tests every time I save the engine. I built Lazr, a crew of agents that raises COBOL from the dead as TypeScript and proves nothing changed. Watch all six cursors work at once 👻

## Blog outline (must say it is part of Kiroween 2026)
1. Why COBOL still matters and why rewrites fail quietly
2. Specs first: writing COBOL rules as acceptance criteria
3. Making agents visible: one clock, many cursors
4. Property based tests as the safety net, with the mutation test
5. What Kiro hooks and steering changed in how I build

## Checklist
- [ ] Public GitHub repo with MIT license shown in About
- [ ] `.kiro` at repo root and not ignored
- [ ] Live URL works without login
- [ ] YouTube video public and under 3 minutes
- [ ] Update docs/KIRO.md with real session notes
- [ ] Disclose any pre existing code (none expected)
- [ ] Submit before Dec 4 2026 2:00 PM PT

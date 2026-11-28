# Kiro Crew bonus: Lazr Night Shift

The Best Kiro Crew App prize needs a **separate public repo** made during the submission period, from the same GitHub account.

## Idea
A Kiro Crew project that watches a repo of `.cbl` files. Every night it runs Lazr's Warden over each program and posts a short report to Slack or Telegram: programs proven, programs with a mismatch, and the smallest failing input.

## Steps
1. Install Crew: `curl -fsSL https://download.crew.kiro.dev/cli.sh | sh`, then `kirocrew setup` and `kirocrew gateway`.
2. Create repo `lazr-night-shift` with a `.kiro` folder, a copy of `src/engine`, and a `scripts/prove-all.ts` that runs `verify()` on every `.cbl` file and prints JSON.
3. In the Crew dashboard Projects panel, turn the task into a spec and run it.
4. In the Schedule panel add: "Every night at 2 am run npm run prove-all and send me the summary on Telegram".
5. Write a short README with features, then add the repo link in the Devpost form.

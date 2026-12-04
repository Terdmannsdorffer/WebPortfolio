# Design log (v3)

One line per card: date, card id, what changed, what was checked. Earlier history (M1 to M5 of the December redesign and before) is in `/DESIGN_LOG.md` at the repo root.

## Conflicts between the build prompt and the code

- The prompt names `src/styles/tokens.css`; the code keeps tokens in `design/tokens.json`, generated into CSS by `src/lib/tokens.ts`. Tokens v3 will extend that file.
- The prompt creates `docs/DESIGN_LOG.md`; a root `DESIGN_LOG.md` already holds the history. v3 logs here and points there.

## Log

- 2026-12-03, M0.1: added `docs/BUILD_PROMPT_V3.md`, `docs/PROGRESS.md`, this log, `docs/CREDITS.md`. Checked: the four files exist.

# 23. Núna A2: the CLI knows snooze, answers and hjá þér núna

Plan: `docs/superpowers/plans/2026-12-07-nuna-a2-cli.md`. Huginn card `03a9bf9a`, plan row `28e57795`. No migration.

## What was wrong

Núna A1 put the data and the rules in the database and the web (snooze days, action kinds, answers, `mineNow`), but the CLI still read the board the old way. `pull` listed everything, a snoozed card looked like any other, a closed yesno action showed no answer, and the session start line counted by `waitsFor`, a rule that no longer matched the web.

## What was built

- `cli/lib/snooze.mjs`, `mine.mjs` and `actions.mjs`: `.mjs` copies of `snooze.ts`, `mine.ts` and `actions.ts` in `src/vinnubord/lib`, held equal by `cli/lib/parity.test.mjs`. `actions.mjs` adds `KIND_LABEL` and `answerText`, CLI only. `waitsFor` is deleted on both sides (`status.ts`, `status.mjs`); `toneOf` in the CLI takes a snoozed map.
- `action add` and `action set` take `--title --kind --advice --snooze --snooze-reason`. `action done` takes `--answer yes|no` and `--text`, and refuses a yesno without `--answer` and a text action without `--text`. New: `action snooze <aid> --until YYYY-MM-DD [--reason]`, `action wake`, `action ack`, `item snooze`, `item wake`. The pure checks are in `cli/lib/write.mjs`; `parseDay` refuses today, earlier days and days that do not exist.
- `pull` shows only what is active today: "Svarað síðan síðast" on top (closed by a person, not acknowledged), open actions as one short line, a card's snoozed actions as one count line, and "Frestað (n)" and "Í bið (n)" as count sections. `pull --all` lists everything with full action text. `pull --for <short>` prints "Hjá <X> núna (n)". `pull --brief` counts `mineNow` and reads `Huginn: N bíða Claude (óunnin svör: M), ...`, with the bracket only when answers wait.
- The mirror: `item.md` carries Gerð, Fyrirsögn, Frestað til and Ráðlegging on open actions, a closed action line with `, svar: ..` and `, óunnið`, and the card's own Frestað til line. `saga.md` carries `- Svar:` on closed actions (plus Gerð, Fyrirsögn, Ráðlegging). `STATUS.md` is `pull --all`.
- `sync` warns about a card the service user created that waits on a person with no action or question to them (not snoozed), and about a parked card with an open action or unanswered question. A dry run on metta gave 32 warnings: 1 long description, 31 cards waiting on nobody's action (21 on Heimir, 10 on Árni), 0 parked.
- `cli/README.md` and `CLAUDE.md` describe all of it, the README mirror section included after the final review fixes.

822 vitest tests (49 files), `npm run build` green.

## Reviews

Reviews of Tasks 1 to 4 and the final whole-branch review are recorded by the controller on the Huginn card and in the merge notes; this doc is filled in with them at merge time.

## What Heimir checks

Nothing on the web. The session start line of the next metta session shows the new counts: `Huginn: N bíða Claude, ...` by the `mineNow` rule, with `(óunnin svör: M)` once someone answers an action.

## Open

1. The `/huginn` skill in metta2_new still describes the old flags until plan D. Do not use `--snooze` on Heimir's real actions before plan D is in.
2. The 31 sync warnings on metta (cards waiting on a person with no action or question to them) are input for tiltekt 1.
3. The live board had no snoozed rows and no unhandled answers at build time, so those paths are covered by tests only.
4. After the merge the mirror format changed: every `item.md` with an action is rewritten once by the next `sync` in metta2_new.
5. The `/huginn` skill in metta2_new looks cards up by name in plain `huginn pull` (name uniqueness, finding a card). Plain `pull` no longer lists parked or snoozed cards, so plan D should point those lookups at `pull --all` or `pull --json`.
6. `action ack` and "Svarað síðan síðast" have not run against a real action a person closed. Check both the first time Heimir ticks a box.
7. Deferred: the wake commands report success when nothing was snoozed, and clipped legacy titles carry no ellipsis (the web decides how titles display in plan B).

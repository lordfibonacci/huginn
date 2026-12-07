# 27. Spjall E2: the CLI for chat in an action

Plan: `docs/superpowers/plans/2026-12-07-spjall-e2-cli.md`. Huginn card `03a9bf9a`, plan row `df1a32cd`. No migration.

## What was wrong

Plan E1 put the data and the rules for chat in an action in the database and the shared libraries (`asks`, `reply_to`, `action_id`, `askOf`, `replyOf`), but the CLI could not use them. A session could not answer inside an action, `pull` did not show a question waiting in an action, the session start line did not count it, and the mirror folded action messages into the card chat.

## What was built

- `huginn comment reply <aid> --body ".." [--to <cid>]` (`comment.reply` in `cli/lib/commands.mjs`, `replyTarget` in `cli/lib/write.mjs`). It writes a message into the thread of an action. While a question is pending, `--to` is required and must name an unanswered question: a `--to` naming another message is refused with `Auðkennið <to> er ekki ósvöruð spurning í þræðinum. Ósvaraðar: #...`, and any `--to` while no question is pending is refused with `Engin spurning bíður svars í þessu handtaki, slepptu --to.` (the plan amendment on main, commit fa93ba4, plan E1's open item 2). Without a pending question the message is an ordinary line in the thread.
- `pull --unanswered` (and `--json`): only what waits on Claude, questions in actions and card chat whose newest message is from a person. `unanswered`, `unansweredText` and `unansweredJson` in `cli/lib/format.mjs`. `pull --brief` carries `spurt` and `ósvarað spjall` in the bracket, and the service user entry of `--json` carries `asks` and `chat`.
- Marks in `pull`: the section `Spurt í handtökum`, the marks `spurt` and `Claude svaraði`, an asked card under Bíður Claude with `spurt í handtaki`, and `ósvöruð spurning í þræði` in Svarað síðan síðast. In `pull --for`: the line `Spurt í handtaki:` for the service user, the line `Claude svaraði`, and the footer `## Spurt, bíður Claude (n)`.
- The mirror (`cli/lib/mirror.mjs`): `- Spurt: bíður svars Claude` on an open action that waits, `Spjall í handtakinu:` blocks in `item.md` and `saga.md`, `## Spjall` without action messages, and `, ósvöruð spurning í þræði` on the closed line.
- `cli/README.md` and `CLAUDE.md` describe all of it.

Live outputs (project metta):

```
$ node cli/huginn.mjs pull --unanswered --project metta
Ósvarað: ekkert.
$ node cli/huginn.mjs pull --brief --project metta
Huginn: 11 bíða Claude (óunnin svör: 2), 16 bíða Árna, 51 bíða Heimis
```

`comment reply` against a test card (`9135a9a3`, dropped afterwards; it stays on the board as a closed item, there is no delete command):

```
Svar skráð #dde7aae4 í handtak #7c8a038b.
Villa: Auðkennið 00000000 passar ekki við nein skilaboð í þræðinum í verkefninu.
```

The first line is `comment reply` without `--to` on an action with no question; the second is `--to 00000000`.

923 vitest tests (50 files, `npx vitest run`), `npm run build` green.

## Reviews

- Task 1 (Sonnet build, Opus review): clean; one fix round for the plan amendment fa93ba4 (`--to` names an unanswered question), re-reviewed by Sonnet: clean.
- Task 2 (Sonnet build, Opus review): clean.
- Task 3 (Sonnet build, Opus review): clean.
- Task 4 (Sonnet build, Opus review): 
- Final whole-branch review (Fable): 
- Task 5 (docs) was read by the final review.

## What Heimir checks

Nothing on the web (no web change). The session start line of the next metta session may show `spurt` and `ósvarað spjall` in the bracket once someone asks in an action on the web (plan F1 builds the asking).

## Open

1. Plan G copies the command names (`comment reply`, `--to`, `pull --unanswered`, the bracket of `pull --brief`) into the `/huginn` skill in metta2_new.
2. No real question exists yet (asking is built in F1), so the paths are covered by tests only.
3. The `pendingAsks` reopen change (an unanswered question survives a reopen, Heimir 2026-12-07) is in plan F1, not here. Until F1 the CLI still lets a question fall away on reopen.
4. The mirror changes shape for cards with action threads (none yet): the next `sync` rewrites those `item.md` and `saga.md` once.

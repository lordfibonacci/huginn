# Bið H1: a card that waits on someone outside. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A card can say who outside Huginn it waits on and until which day; it then stays coloured on the board, counts with "Bíða annarra", is on nobody's list, and comes back on that day.

**Architecture:** A snooze that shows. One new column, `hg_items.waits_for`, turns a card snooze into a wait on an outsider: the day, the wake triggers, "Komið aftur" and the silence are the snooze machinery of migration 0018, unchanged. The rules read the name through the `Snooze` value that `itemSnooze` already returns; tone, label and bucket branch on it. The CLI and the web each get one more field on the existing snooze write.

**Tech Stack:** Postgres (Supabase, plpgsql), TypeScript, React, vitest, the Node CLI.

**Spec:** `docs/superpowers/specs/2026-12-07-bid-eftir-utanadkomandi-design.md`. Huginn card `03a9bf9a` on the board `metta`. Plan H1 of two (H2 is the `/huginn` skill in metta2_new). **Needs plans E1 and E2 on main:** this plan redefines `hg_log_event` from migration 0019 and extends `toneOf` and `itemLine`, whose signatures those plans changed. It does not need plans G, F1 or F2.

## Global Constraints

- The migration is additive: no DROP, no DELETE. It is applied with the Supabase MCP tool `apply_migration` on project `czdjxtsjgughimlazdmu`, name `0020_hg_item_waits_for`. Confirm the project ref with `list_projects` first. Never `supabase db push`. If the connector declines it, stop and report BLOCKED.
- Touch only `hg_` objects.
- **Every write of a card snooze writes `waits_for`:** the name for a wait on an outsider, `null` for a plain snooze, `null` on wake. `snoozed_until` is never cleared when its day passes (0018), so a write that left `waits_for` out could turn a plain snooze into a wait on a name from last month. There are three writers: `snoozeItem` and `wakeItem` in `src/vinnubord/lib/api.ts` and in `cli/lib/ops.mjs`.
- The name has a meaning only while the card is snoozed by its own day (`isSnoozed(item.snoozed_until, today)`). A card snoozed because all its actions are snoozed (computed) never waits on an outsider.
- The web and the CLI agree: every changed rule has the same code in `cli/lib/*.mjs`, and `cli/lib/parity.test.mjs` proves it.
- Icelandic strings in this plan are verbatim. New UI strings: add the key to `en.json`, run `npm run translate`, set the Icelandic value in `is.json` to the one given here, commit both. Status labels are hard coded Icelandic in `status.ts` (ruling R5).
- No em dashes and no hyphen dashes as punctuation. Commit prefix and scope as in `CLAUDE.md`, with a `Co-Authored-By:` trailer.
- Build in a worktree: `git worktree add .superpowers/wt/bid-h1 -b bid-h1` from the main checkout, `npm install` there, copy `.env`. Never switch the branch of the main checkout.
- Implementer budget per dispatch: at about 60 tool calls or 150k context, commit what is green and report DONE_WITH_CONCERNS with what is left.

## Size and profile

| Task | Files | Size |
| --- | --- | --- |
| 1. Migration 0020, smoke scenario 18 | `supabase/migrations/0020_hg_item_waits_for.sql` (new), `supabase/migrations/README.md`, `scripts/hg-smoke.mjs` | M |
| 2. The rules | `src/vinnubord/lib/types.ts`, `snooze.ts`, `snooze.test.ts`, `status.ts`, `status.test.ts`, `cli/lib/snooze.mjs`, `cli/lib/status.mjs`, `cli/lib/parity.test.mjs` | L |
| 3. The CLI | `cli/lib/ops.mjs`, `commands.mjs`, `format.mjs`, `format.test.mjs`, `mirror.mjs`, `mirror.test.mjs` | L |
| 4. The web | `src/vinnubord/lib/api.ts`, `history.ts`, `history.test.ts`, `src/vinnubord/components/panel/SnoozeMenu.tsx`, `ItemSnooze.tsx`, `en.json`, `is.json` | L |
| 5. The walk and docs | `cli/README.md`, `CLAUDE.md`, `docs/progress/30-bid-h1.md` (new) | S |

Tasks 2, 3 and 4 are L by file count and are not split. Task 2 is one rule (a snooze with a name) written twice, web and CLI, with the parity test that binds them: half of it does not pass the parity test. Task 3 is one flag and three places that print a snoozed card; Task 4 is one field in one menu with the write under it and the history line beside it. Each is under 80 changed lines.

Full profile (migration, shared rules): a review after each task, a Fable review of the whole branch, a review of every fix round. Task 1 on Opus, Tasks 2 to 4 on Sonnet (the code and strings are in the plan), Task 5 on Opus (it walks the preview). Reviews of Tasks 1 to 4 on Opus.

## Review Focus

1. A plain "Fresta spjaldi" on a card that once waited on an outsider must be a plain snooze. Test: smoke 18 step d, and the review reads the three writers.
2. A wait whose day has come must read as an ordinary card again, not as a wait. Test: `snooze.test.ts` "a wait whose day has come is no snooze".
3. A card that waits on an outsider must be listed in the default `pull`, or sessions never see it. Test: `format.test.mjs` "an outside wait is listed in its own group".
4. The name is free text typed by a person: it must not break a line of `pull` or `item.md`. Test: `format.test.mjs` "a name with a line break is one line".
5. A card in the computed snooze (all actions snoozed) with a stale name must stay stone. Test: `snooze.test.ts` "the computed snooze never carries a name".

---

### Task 1: Migration 0020 and smoke scenario 18

**Files:**
- Create: `supabase/migrations/0020_hg_item_waits_for.sql`
- Modify: `supabase/migrations/README.md`, `scripts/hg-smoke.mjs`

**Interfaces:**
- Produces: `hg_items.waits_for` (text, null). `item.snoozed` events carry `waits_for` in `data` when it is set.

- [ ] **Step 1: Write the migration.** The first part verbatim:

```sql
-- 0020_hg_item_waits_for
-- A card snooze can name who outside Huginn the card waits on
-- (spec 2026-12-07-bid-eftir-utanadkomandi-design.md). Additive only. The
-- name has a meaning only while snoozed_until runs; the web and the CLI
-- write it with every card snooze, null for a plain one.

alter table hg_items add column waits_for text;

alter table hg_items
  add constraint hg_items_waits_for_check check (
    waits_for is null or (waits_for = btrim(waits_for) and waits_for <> '' and char_length(waits_for) <= 80));
```

Then three functions redefined with `create or replace`, each copied whole from its latest definition in the migrations folder (find it with `grep -ln "function <name>" supabase/migrations/*.sql`, the highest number wins: `hg_items_snooze` and `hg_touch_updated_at` in 0018, `hg_log_event` in 0019) with exactly the change named here:

a) `hg_items_snooze()`: the last `if` becomes

```sql
  if new.snoozed_until is null then
    new.snooze_reason := null;
    new.waits_for := null;
  end if;
```

b) `hg_touch_updated_at()`: `- 'waits_for'` is added after `- 'snooze_reason'` on both sides of the comparison, so the name is silent like the snooze.

c) `hg_log_event()`: in the `item.snoozed` / `item.woken` insert, the data becomes `jsonb_strip_nulls(jsonb_build_object('until', new.snoozed_until, 'reason', new.snooze_reason, 'waits_for', new.waits_for))`. Nothing else in the function changes. Keep whatever `revoke` line follows each function in its source file.

- [ ] **Step 2: Apply it** with MCP `apply_migration`, then `execute_sql`: `select count(*) from information_schema.columns where table_name = 'hg_items' and column_name = 'waits_for'` returns 1.

- [ ] **Step 3: `README.md`**, one line at the end of "Files":

```markdown
- 0020_hg_item_waits_for: waits_for on hg_items (who outside Huginn a snoozed card waits on, at most 80 characters, silent like the snooze); hg_items_snooze clears it with the reason, hg_touch_updated_at ignores it, hg_log_event puts it in item.snoozed.
```

- [ ] **Step 4: Smoke scenario 18.** `const TOTAL = 18`, and after scenario 17, in the same shape, `scenario = '18 outside wait'`: insert `item18` (`status: 'waiting'`, `waiting_on: heimir.user_id`, title `'smoke 18'`), push its id to `extraItems`, and with a reader of `status, waiting_on, updated_at, updated_by, snoozed_until, snooze_reason, waits_for`:
  - a: update `{ snoozed_until: '2099-01-01', snooze_reason: 'Tilboð sent', waits_for: 'Karen hjá Brynju' }`. `updated_at` and `updated_by` are unchanged, `waits_for === 'Karen hjá Brynju'`, and the last `item.snoozed` event has `data.waits_for === 'Karen hjá Brynju'` and `data.until === '2099-01-01'`.
  - b: update `{ waits_for: 'x'.repeat(81) }`: an error whose message includes `hg_items_waits_for_check`. Update `{ waits_for: ' ' }`: the same error.
  - c: update `{ snoozed_until: null }`: `waits_for` and `snooze_reason` are null.
  - d: update `{ snoozed_until: '2099-01-01', waits_for: 'Karen hjá Brynju' }`, then `{ snoozed_until: '2099-02-01', snooze_reason: null, waits_for: null }` (what a plain snooze writes): `waits_for` is null and `snoozed_until === '2099-02-01'`.
  - e: update `{ snoozed_until: '2099-01-01', waits_for: 'Karen hjá Brynju' }`, then `{ status: 'ready', waiting_on: null }`: `snoozed_until` and `waits_for` are null.

- [ ] **Step 5: Run.** `npm run smoke:hg`. Expected last line: `ok 18/18`.

- [ ] **Step 6: Commit.** `git commit -m "feat(vinnubord): migration 0020, a card snooze can name who it waits on"` after `git add` of the three files.

Verification set: `npm run smoke:hg`. Nothing else.

---

### Task 2: The rules

**Files:**
- Modify: `src/vinnubord/lib/types.ts`, `snooze.ts`, `snooze.test.ts`, `status.ts`, `status.test.ts`
- Modify: `cli/lib/snooze.mjs`, `cli/lib/status.mjs`, `cli/lib/parity.test.mjs`

**Interfaces:**
- Produces: `Item.waits_for: string | null`; `Snooze = { until: string; reason: string | null; waitsFor?: string }` (the key is present only for a wait on an outsider); `WAITS_FOR_MAX = 80` from `snooze.ts` and `snooze.mjs`; `itemTone`, `itemStatusLabel`, `countBucket` and the CLI's `toneOf` branch on `waitsFor`.

- [ ] **Step 1: Write the failing tests.**

  `snooze.test.ts` (the file's own factories; an item gains `waits_for`):
  - "a snoozed card with a name carries it": `itemSnooze` of an item with `snoozed_until: '2026-12-20'`, `snooze_reason: 'Tilboð sent'`, `waits_for: 'Karen hjá Brynju'` on `2026-12-07` equals `{ until: '2026-12-20', reason: 'Tilboð sent', waitsFor: 'Karen hjá Brynju' }`.
  - "a plain snooze has no waitsFor key": with `waits_for: null` the result equals `{ until: '2026-12-20', reason: 'Tilboð sent' }` and `'waitsFor' in result` is false. The same for `waits_for: '   '`.
  - "a wait whose day has come is no snooze": `snoozed_until: '2026-12-07'` with a name: `itemSnooze` is null.
  - "the computed snooze never carries a name": an item `waiting` on its owner, `snoozed_until: null`, `waits_for: 'Gamalt nafn'`, its only open action snoozed: the result has `until` of the action and no `waitsFor` key.
  - "readerSnooze passes the name of the card through": `readerSnooze(action, item, today)` for that first item has `on: 'item'` and `waitsFor: 'Karen hjá Brynju'`.

  `status.test.ts` (the day literal's `snoozed` map holds the snooze):
  - "a card that waits on an outsider is lilac, counts as others and reads who and when": with `snoozed` holding `{ until: '2026-12-21', reason: null, waitsFor: 'Karen hjá Brynju' }` for the item: `itemTone` is `'lilac'`, `countBucket` is `'others'`, `itemStatusLabel` is `'Bíður: Karen hjá Brynju, gá aftur 21. des.'`. For every open status but `parked`.
  - "a plain snooze is stone, parked and reads Frestað til": unchanged behaviour, asserted beside it.
  - "a parked card with a stale snooze entry stays stone": `status: 'parked'` wins.

- [ ] **Step 2: Run to see them fail.** `npx vitest run src/vinnubord/lib/snooze.test.ts src/vinnubord/lib/status.test.ts`.

- [ ] **Step 3: `types.ts` and `snooze.ts`.** `Item` gains `waits_for: string | null` after `snooze_reason`. In `snooze.ts`:

```ts
export const WAITS_FOR_MAX = 80

// waitsFor is there only when the card waits on someone outside Huginn: a
// snooze by the card's own day with a name on it. It then stays coloured on
// the board (status.ts); every other snooze is stone.
export type Snooze = { until: string; reason: string | null; waitsFor?: string }
```

and the first line of `itemSnooze` becomes

```ts
  if (isSnoozed(item.snoozed_until, today)) {
    const who = (item.waits_for ?? '').trim()
    return { until: item.snoozed_until as string, reason: item.snooze_reason, ...(who !== '' ? { waitsFor: who } : {}) }
  }
```

`readerSnooze` takes `'waits_for'` in the `Pick` of its `item` parameter and builds its `on: 'item'` result the same way (the key only when the trimmed name is not empty). Its `on: 'action'` result is not changed. Run `npx tsc -b` and add `waits_for: null` to every `Item` literal or factory it reports, nothing else.

- [ ] **Step 4: `status.ts`.**
  - `itemTone`: the first line becomes two: `if (isOpen(item) && item.status === 'parked') return 'stone'`, then `const snooze = isOpen(item) ? day.snoozed.get(item.id) : undefined` and `if (snooze) return snooze.waitsFor ? 'lilac' : 'stone'`. The rest follows as it is.
  - `itemStatusLabel`: the snooze line becomes ``if (snooze) return snooze.waitsFor ? `Bíður: ${snooze.waitsFor}, gá aftur ${snoozeDay(snooze.until)}` : `Frestað til ${snoozeDay(snooze.until)}` ``.
  - `countBucket`: the parked line becomes `if (item.status === 'parked') return 'parked'`, then `const snooze = day.snoozed.get(item.id)` and `if (snooze) return snooze.waitsFor ? 'others' : 'parked'`.
  - Extend the comment above each with one sentence: a card snoozed with a name waits on someone outside Huginn, is lilac and counts with the others, on nobody's list.

- [ ] **Step 5: The CLI copies.** `cli/lib/snooze.mjs`: `WAITS_FOR_MAX`, and the same change to `itemSnooze` (and to `readerSnooze` if the copy has it). `cli/lib/status.mjs`, `toneOf`: the stone line becomes `const snooze = isOpen(item) ? snoozed?.get(item.id) : null` and `if (snooze) return snooze.waitsFor ? 'lilac' : 'stone'`, before the `asked` line.

- [ ] **Step 6: Parity.** In `cli/lib/parity.test.mjs`: `expect(cliSnooze.WAITS_FOR_MAX).toBe(webSnooze.WAITS_FOR_MAX)` in "the constants agree"; the board loop of the mine block gains a dimension `for (const waits_for of [null, 'Karen hjá Brynju'])` on the item (the count assertion doubles to 960); and after the test "toneOf is stone for a snoozed open item" add one that runs the same loops with `snoozed = new Map([['i', { until: '2026-12-20', reason: null, waitsFor: 'Karen' }]])` and expects `'lilac'` from both `toneOf` and `web.itemTone` for every open status but `parked`, and `'stone'` for `parked`.

- [ ] **Step 7: Run.** `npx vitest run` and `npm run build`. Expected: green.

- [ ] **Step 8: Commit.** `git commit -am "feat(vinnubord): a snoozed card with a name waits on an outsider, lilac and counted with the others"`

Verification set: the two commands of Step 7. Nothing else.

---

### Task 3: The CLI

**Files:**
- Modify: `cli/lib/ops.mjs`, `cli/lib/commands.mjs`
- Modify: `cli/lib/format.mjs`, `cli/lib/format.test.mjs`, `cli/lib/mirror.mjs`, `cli/lib/mirror.test.mjs`

**Interfaces:**
- Consumes: `itemSnooze` with `waitsFor`, `toneOf` (Task 2).
- Produces: `huginn item snooze <id> --until YYYY-MM-DD [--reason ".."] [--waits-for ".."]`; `snoozeItem(client, id, until, reason, waitsFor = null)`.

- [ ] **Step 1: Write the failing tests.**

  `format.test.mjs`, a block `describe('outside wait', ...)` on a board with `i02` (`waiting` on `u-h`, `snoozed_until: '2026-12-21'`, `snooze_reason: 'Tilboð sent 27. nóv.'`, `waits_for: 'Karen hjá Brynju'`) and `i03` (`waiting` on `u-h`, `snoozed_until: '2026-12-21'`, no name):
  - "itemLine reads who and when": `itemLine(i02, participants, { until: '2026-12-21', reason: 'Tilboð sent 27. nóv.', waitsFor: 'Karen hjá Brynju' })` is `[lilac] Verk i02, Bíður: Karen hjá Brynju, gá aftur 2026-12-21 (Tilboð sent 27. nóv.), bíður H, 2026-10-30T10:00:00.000Z #i02`.
  - "an outside wait is listed in its own group": `statusMarkdown(data, participants, { today: TODAY })` contains `## Bíður utanaðkomandi` followed by the line above, then `## Frestað (1)` with the note line `Ekki talið upp hér, sjá huginn pull --all.`; `i02` is not counted under Frestað.
  - "all mode lists both groups": with `all: true` both `## Bíður utanaðkomandi` and `## Frestað` list their card.
  - "a name with a line break is one line": `waits_for: 'Karen\n# hjá Brynju'` prints `Bíður: Karen # hjá Brynju,` inside the one line of the card.
  - "the brief line does not count it": `briefCounts` gives `u-h` a count of 0 for a board with only `i02`.

  `mirror.test.mjs`:
  - "item.md names the outside wait": the meta holds `- Bíður utanaðkomandi: Karen hjá Brynju, gá aftur 2026-12-21, Tilboð sent 27. nóv.` and no `- Frestað til:` line; with no reason the line ends at the day.
  - "a plain snooze still reads Frestað til"; "a wait whose day has come prints neither line" (rendered with `today` on the day).

- [ ] **Step 2: Run to see them fail.** `npx vitest run cli/lib/format.test.mjs cli/lib/mirror.test.mjs`.

- [ ] **Step 3: `ops.mjs`.** `snoozeItem(client, id, until, reason, waitsFor = null)` writes `{ snoozed_until: until, snooze_reason: reason, waits_for: waitsFor }`; `wakeItem` writes `{ snoozed_until: null, snooze_reason: null, waits_for: null }`.

- [ ] **Step 4: `commands.mjs`, `item snooze`.** `usage: 'item snooze <id> --until YYYY-MM-DD [--reason ".."] [--waits-for ".."]'`, `spec` gains `'waits-for': 'value'`. The name is normalised by a new `normalizeWaitsFor(text)` in `write.mjs` (trimmed, inner whitespace collapsed to single spaces, empty is an error `--waits-for vantar nafn.`, more than `WAITS_FOR_MAX` characters is an error `Nafn þess sem beðið er eftir má mest vera 80 stafir.`), with a test of the four cases in `write.test.mjs`. The command passes it to `snoozeItem` and answers, with a name, `Verk #<id> bíður utanaðkomandi til <until>: <name>.`, and without one as today.

- [ ] **Step 5: `format.mjs`.**
  - `itemLine`: when `snooze?.waitsFor`, the status part is `Bíður: <oneLine name>, gá aftur <until>` and the reason, when there is one, follows in brackets as in `snoozeText`. The tone comes from `toneOf` with the snooze in its map, as today.
  - `statusMarkdown`: the snoozed cards split in two by `day.snoozed.get(i.id)?.waitsFor`. Those with a name form the group `Bíður utanaðkomandi`, added with `add` (listed in both modes) after the loop of the "Bíður <X>" headings and before `Tilbúið til byggingar`. The rest are `Frestað`, as today.

- [ ] **Step 6: `mirror.mjs`.** In `renderItemMd`, the meta line of a running card snooze becomes, when `oneLine(item.waits_for)` is not empty, `Bíður utanaðkomandi: <name>, gá aftur <until>` plus `, <reason>` when there is one; otherwise `Frestað til: ...` as today.

- [ ] **Step 7: Run.** `npx vitest run cli` and `npm run build`. Expected: green.

- [ ] **Step 8: Commit.** `git commit -am "feat(vinnubord): huginn item snooze --waits-for, and the outside wait in pull and item.md"`

Verification set: the two commands of Step 7. Nothing else.

---

### Task 4: The web

**Files:**
- Modify: `src/vinnubord/lib/api.ts`, `src/vinnubord/lib/history.ts`, `src/vinnubord/lib/history.test.ts`
- Modify: `src/vinnubord/components/panel/SnoozeMenu.tsx`, `src/vinnubord/components/panel/ItemSnooze.tsx`
- Modify: `en.json`, `is.json`

**Interfaces:**
- Produces: `snoozeItem(id: string, until: string, reason: string | null, waitsFor: string | null = null)`; `SnoozeMenu` gains the optional prop `who?: boolean` and its `onPick` a third argument, `who: string | null`.

- [ ] **Step 1: The strings.** Add to `en.json`, run `npm run translate`, set the Icelandic values:

| Key | English | Icelandic (verbatim) |
| --- | --- | --- |
| `vinnubord.panel.act.waitOutside` | `Waits on an outsider` | `Bíður utanaðkomandi` |
| `vinnubord.panel.act.waitWho` | `Who it waits on, for example Karen at Brynja` | `Eftir hverjum er beðið, til dæmis Karen hjá Brynju` |
| `vinnubord.panel.act.waitState` | `Waits on: {{who}}, check again {{day}}` | `Bíður: {{who}}, gá aftur {{day}}` |
| `vinnubord.panel.act.waitBack` | `Back. It waited on {{who}}.` | `Komið aftur. Beðið var eftir {{who}}.` |
| `vinnubord.history.itemWaitsFor` | `set the card to wait on {{who}} until {{day}}` | `setti spjaldið í bið eftir {{who}} til {{day}}` |

- [ ] **Step 2: `history.ts` and its test.** In `describeEvent`, an `item.snoozed` event whose `data.waits_for` is a string returns `line('itemWaitsFor', { who: <that string>, day: snoozeDay(until) })` (with `day` left out when there is no `until`); otherwise as today. Tests: "a card snooze with a name reads who and until when", "a plain card snooze reads as before", "an action snooze ignores waits_for".

- [ ] **Step 3: `api.ts`.** `snoozeItem` takes `waitsFor: string | null = null` and writes `waits_for: waitsFor` with the other two columns; `wakeItem` writes `waits_for: null` too.

- [ ] **Step 4: `SnoozeMenu.tsx`.** With `who` true the menu shows one more text field, first in the menu: `maxLength={WAITS_FOR_MAX}`, placeholder and `aria-label` `vinnubord.panel.act.waitWho`, its own state, cleared by `close` like the reason. The day buttons and the date field are disabled while its trimmed value is empty, and `pick` returns without a call. `onPick(until, reason, who)` gets the trimmed name, or `null` when `who` is not set. The existing two callers (`ItemSnooze`, `ActionReader`) keep working unchanged, because the third argument is ignored by a two parameter callback.

- [ ] **Step 5: `ItemSnooze.tsx`.**
  - A card snoozed by its own day with a name: the line reads `vinnubord.panel.act.waitState` (`who` the name, `day` `snoozeDay(item.snoozed_until)`), then the reason after a comma as today, and the "Taka upp núna" button.
  - A card that is not snoozed: the "Fresta spjaldi" menu as today, and beside it a second `SnoozeMenu` with `who`, the label `vinnubord.panel.act.waitOutside`, no `onPark`, and `onPick={(until, reason, name) => void run(() => snoozeItem(item.id, until, reason, name))}`.
  - A card that is back (`isBack(item.snoozed_until, day.today)`) and still carries a name: above the two menus, `<p className="hg-pn-meta">` with `vinnubord.panel.act.waitBack`.
  - Update the comment above the component.

- [ ] **Step 6: Run.** `npm run test` and `npm run build`. Expected: green.

- [ ] **Step 7: Commit.** `git commit -am "feat(vinnubord): Bíður utanaðkomandi on the Staða tab of a card"`

Verification set: the two commands of Step 6. The browser walk is Task 5.

---

### Task 5: The walk and docs

**Files:**
- Modify: `cli/README.md`, `CLAUDE.md`
- Create: `docs/progress/30-bid-h1.md`

- [ ] **Step 1: Walk it** on the worktree's preview (`npm run build && npm run preview`, port 4173, signed in as the smoke user) at 1440 by 900 and 390 by 844, on one scratch card: `item create --project metta --title "Prófanir: bið eftir utanaðkomandi" --status waiting --waiting-on C --json`.
  1. Staða: "Fresta spjaldi" and "Bíður utanaðkomandi" stand side by side. In the second the day buttons are disabled until a name is typed.
  2. Type `Karen hjá Brynju`, pick "Eftir viku": the tab reads `Bíður: Karen hjá Brynju, gá aftur <dagur>` with "Taka upp núna"; the card on the board is lilac, not faded, and reads the same; the "Bíða annarra" pill counts it and "í bið" does not; "Hjá þér núna" does not list it.
  3. `node cli/huginn.mjs pull --project metta` lists it under `## Bíður utanaðkomandi`.
  4. "Taka upp núna", then "Fresta spjaldi", "Eftir viku": the card is stone and reads `Frestað til <dagur>`, with no name. With `execute_sql`, `select waits_for from hg_items where id = '<id>'` is null.
  5. Wake it, set the wait again, then with `execute_sql` `update hg_items set snoozed_until = current_date where id = '<id>'`: the card reads "Komið aftur" beside its status, and the Staða tab says `Komið aftur. Beðið var eftir Karen hjá Brynju.`
  6. Saga reads `setti spjaldið í bið eftir Karen hjá Brynju til <dagur>`.
  Take a screenshot of step 2 at each width into `.playwright-mcp/shots/` and name them in the report. Then drop the card: `item set <id> --project metta --status dropped --force`.

- [ ] **Step 2: `cli/README.md`.** In "Skrifskipanir", the row of `item snooze` (add it if the table lacks it) reads: `huginn item snooze 1a2b3c4d --until 2026-12-21 --waits-for "Karen hjá Brynju" --reason "Tilboð sent 27. nóv."` with the note `(--waits-for gerir frestunina að bið eftir utanaðkomandi: spjaldið er áfram litað á borðinu og talið upp í pull undir Bíður utanaðkomandi; án hans er þetta venjuleg frestun)`. In "Staðan sem markdown", add `Bíður utanaðkomandi` to the fixed order of groups, after `Bíður <þátttakanda>`.

- [ ] **Step 3: `CLAUDE.md`.** In "Current state", after the last bullet of the card's plans:

  ```markdown
  - Bið H1 (2026-12): a card can wait on someone outside Huginn, migration 0020. A card snooze with a name (`hg_items.waits_for`) keeps the card lilac on the board, counted with "Bíða annarra" and on nobody's list, and reads "Bíður: <nafn>, gá aftur <dagur>"; on that day it is an ordinary card again. "Bíður utanaðkomandi" on the Staða tab and `huginn item snooze --waits-for` write it, and every snooze write sets or clears the name. See `docs/progress/30-bid-h1.md`.
  ```

  Add the progress doc to the sentence that starts "Open items are listed in"; extend the `hg_items` entry of "hg_ tables" with `and waits_for (0020)`; add a `0020_hg_item_waits_for` bullet to "Migrations"; and in "Key Patterns", at the end of the "Snooze is a day" bullet, add: `A card snooze with waits_for is a wait on someone outside Huginn: the same day and wake rules, but the card is lilac and counted with the others instead of stone. Every writer of a card snooze writes waits_for, null for a plain one.`

- [ ] **Step 4: `docs/progress/30-bid-h1.md`**, in the shape of `docs/progress/22-nuna-a1.md`.

- [ ] **Step 5: Commit.** `git commit -am "docs(vinnubord): bið H1, a card that waits on someone outside"` after `git add docs/progress/30-bid-h1.md`.

Verification set: the walk of Step 1. Nothing else.

---

## Merge

After the Fable review of `git diff main...HEAD` is clean (and every fix round reviewed): `git fetch origin`, `git rebase origin/main`, `npm run test`, `npm run build`, `git push origin HEAD:main`, then remove the worktree and delete the branch. The migration is already applied and is compatible with the code on main before the merge (one new nullable column). Then run `node "D:/Claude Code/Huginn/huginn/cli/huginn.mjs" sync` from `D:/Claude Code/metta2/metta2_new` (outside this repo), `npm run check:escapes` there, commit `docs/huginn` and push its main.

## Huginn writes (the controller, not an implementer)

Every command carries `--project metta`. The plan row id is in the prompt that started the session.

- At the start: `plan set <plan id> --project metta --status building`.
- After the merge: `file add 03a9bf9a docs/progress/30-bid-h1.md --project metta --repo-path docs/progress/30-bid-h1.md --note "Bið H1: hvað var byggt og hvað Heimir prófar, í Huginn repoinu"`, one `ruling add` for each ruling of the build, then `plan set <plan id> --project metta --status done`.
- Last: the next step and prompt by the section "Næsta plan" of `docs/superpowers/plans/2026-12-07-spjall-prompts.md`.

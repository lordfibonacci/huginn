# Prompt á hvert plan: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every plan of a Huginn card carries its own build prompt and the plans it needs done first, the card says which plans may be built now and offers a copy button per plan, and "Halda áfram" copies the prompt of the plan that is next. A plan can be stopped with a reason, and a build session cannot start a plan that waits or is stopped.

**Architecture:** Three additive columns on `hg_plans` (`prompt`, `needs`, `hold`). One pure rule module, `src/vinnubord/lib/planOrder.ts`, copied to `cli/lib/planOrder.mjs` and pinned by the parity test, decides everything shown: the state of each plan, the line above the list, the next plan. The CLI writes both columns (`plan add`, `plan set`, new `plan prompt`), the mirror prints the order, the web shows it in `PlanList` and `ResumeButton`. No trigger changes.

**Tech Stack:** Postgres (Supabase), the Node CLI (plain ESM), React 19 + TypeScript, vitest, react-i18next.

**Spec:** `docs/superpowers/specs/2026-12-09-prompt-a-hvert-plan-design.md`. Read it first. Huginn card "Huginn: prompt á hvert plan" on the board `metta` (the ids are in the prompt that started the session).

## Global Constraints

- The migration is additive: no DROP, no DELETE, no trigger or function change. It is applied with the Supabase MCP tool `apply_migration` on project `czdjxtsjgughimlazdmu`, name `0023_hg_plan_prompt_needs`. Confirm the project ref with `list_projects` first. Never `supabase db push`. If the connector declines it, stop and report BLOCKED. If `ls supabase/migrations` shows 0023 taken, use the next free number in the file name, the apply name, the README line and the CLAUDE.md bullet.
- Touch only `hg_` objects.
- A prompt, needs or hold write logs no event and turns nothing unread. Nothing in this plan changes `hg_log_event`, `hg_plan_moves_item` or any other trigger.
- A card "uses the order" when at least one of its plans has a prompt, a needs entry or a hold. Every other card looks exactly as it does today on the web. In the mirror such a card gains only the `- Auðkenni:` line on its open plans.
- The prompt text is never printed in `item.md`, `saga.md` or `pull`. `pull --json` carries it as it carries every column.
- `cli/lib/planOrder.mjs` is a copy of `src/vinnubord/lib/planOrder.ts` without the types. `cli/lib/parity.test.mjs` proves they agree.
- Icelandic text in this plan is verbatim. New UI strings: add the key to `en.json`, run `npm run translate`, set the Icelandic value in `is.json` to the one given here, commit both. The hand written Icelandic values must not be retranslated.
- Rules in `vinnubord.css` read only `--hg-*` tokens. No coloured left rail and no tinted bordered box anywhere.
- No em dashes and no hyphen dashes as punctuation, in code, comments, copy or docs. Commit prefix and scope as in `CLAUDE.md`, with a `Co-Authored-By:` trailer.
- Build in a worktree: `git worktree add .superpowers/wt/plan-prompt -b plan-prompt` from the main checkout, `npm install` there, copy `.env` and `src/shared/i18n/locales/.is.cache.json`. Never switch the branch of the main checkout.
- The CLI in the worktree is run as `node cli/huginn.mjs <command> --project metta` (this repo has no `.huginn-project` file).
- Implementer budget per dispatch: at about 60 tool calls or 150k context, commit what is green and report DONE_WITH_CONCERNS with what is left. Read code in large ranges with Read.

## Size and profile

| Task | Files | Size |
| --- | --- | --- |
| 1. Migration 0023 and smoke scenario 21 | `supabase/migrations/0023_hg_plan_prompt_needs.sql` (new), `supabase/migrations/README.md`, `scripts/hg-smoke.mjs` | S |
| 2. The rule on the web | `src/vinnubord/lib/planOrder.ts` (new), `planOrder.test.ts` (new), `types.ts`, three test fixtures (`continuation.test.ts`, `recent.test.ts`, `layout.test.ts`) | M |
| 3. The rule in the CLI and the flag parsers | `cli/lib/planOrder.mjs` (new), `cli/lib/parity.test.mjs`, `cli/lib/write.mjs`, `cli/lib/write.test.mjs` | M |
| 4. The commands | `cli/lib/ops.mjs`, `cli/lib/commands.mjs` | S |
| 5. The mirror | `cli/lib/mirror.mjs`, `cli/lib/mirror.test.mjs` | S |
| 6. The web | `src/vinnubord/lib/continuation.ts`, `continuation.test.ts`, `components/panel/PlanList.tsx`, `components/panel/StatusTab.tsx`, `vinnubord.css`, `en.json`, `is.json` | M |
| 7. The walk and docs | `cli/README.md`, `CLAUDE.md`, `docs/progress/NN-prompt-a-hvert-plan.md` (new) | S |
| 8. The skill text, in metta2_new | `.claude/skills/huginn/SKILL.md` in `D:/Claude Code/metta2/metta2_new` (outside this repo) | S |
| 9. The data move (the controller) | no file: CLI writes on two cards | S |

Task 6 has seven files and stays one task: it is one surface (the Staða tab) with one walk, and a split would have two tasks edit the same two translation files and the same tab.

Full profile (a migration): a review after each of Tasks 1 to 7, a Fable review of the whole branch, a review of every fix round. Tasks 2, 3, 4 and 5 on Sonnet (the code that decides something and the tests are in the plan). Tasks 1, 6 and 7 on Opus. Reviews on Opus. Task 8 is a transcription on Sonnet with no code review of its own, the Fable review reads its diff. Task 9 is the controller's.

## Review Focus

1. A needed plan that was deleted must not block a plan forever: an id in `needs` that is no plan of the card counts as done. Test: `planOrder.test.ts` "a needed plan that is gone counts as done".
2. Two plans that need each other (written past the CLI) must not hang or crash the panel or `sync`: both read as waiting, and `needsProblem` names the cycle. Test: `planOrder.test.ts` "two plans that need each other both wait and nothing loops".
3. A prompt file saved by PowerShell or an editor starts with a byte order mark, and an empty or blank file is no prompt: the mark is dropped (the session title hook needs `Lotuheiti:` at the start of a line) and a blank text is stored as `null`. Test: `write.test.mjs` "promptOf drops a byte order mark and reads a blank file as no prompt".
4. `--needs` with the short id of a plan on another card must be refused, not saved. Test: `write.test.mjs` "parseNeeds knows only the plans of the card".
5. A card whose plans carry no prompt, no needs and no hold must look as today: no line above the list, no state lines, and "Halda áfram" as before. Tests: `planOrder.test.ts` "a card that does not use the order has no line", `mirror.test.mjs` "a card that does not use the order gains only the id line", `continuation.test.ts` "without a plan prompt the card's own prompt is used".

---

### Task 1: Migration 0023 and smoke scenario 21

**Files:**
- Create: `supabase/migrations/0023_hg_plan_prompt_needs.sql`
- Modify: `supabase/migrations/README.md` (one line at the end of `## Files`)
- Modify: `scripts/hg-smoke.mjs` (`TOTAL`, one new scenario before `'6 cascade'`)

**Interfaces:**
- Produces: columns `hg_plans.prompt text` (nullable), `hg_plans.needs uuid[] not null default '{}'` and `hg_plans.hold text` (nullable), live on the shared database.

**Verification set (nothing else needs checking by the implementer):** `npm run smoke:hg` prints `ok 21/21`.

- [ ] **Step 1: Write the migration file**

```sql
-- 0023_hg_plan_prompt_needs
-- Every plan can carry its own build prompt, the plans of the same card it
-- needs done before it starts, and a hold: the reason it must not start yet
-- (spec 2026-12-09-prompt-a-hvert-plan-design.md). Additive only. No trigger
-- changes: hg_log_event logs a plan on insert and on a status change only, so
-- a prompt, needs or hold write logs nothing, and hg_plan_moves_item fires on
-- status only.

alter table hg_plans add column prompt text;
alter table hg_plans add column needs uuid[] not null default '{}';
alter table hg_plans add column hold text;
```

- [ ] **Step 2: Apply it**

`list_projects` to confirm `czdjxtsjgughimlazdmu`, then `apply_migration` with name `0023_hg_plan_prompt_needs` and the file's text. Then `execute_sql`:

```sql
select column_name, data_type, is_nullable, column_default
from information_schema.columns
where table_name = 'hg_plans' and column_name in ('prompt', 'needs', 'hold') order by column_name;
```

Expected: three rows, `hold` `text` `YES` null, `needs` `ARRAY` `NO` `'{}'::uuid[]` and `prompt` `text` `YES` null.

- [ ] **Step 3: Add the README line**

At the end of the list under `## Files` in `supabase/migrations/README.md`:

```
- 0023_hg_plan_prompt_needs: prompt (the build prompt of the plan), needs (ids of plans of the same card that must be done first) and hold (the reason a plan must not start yet) on hg_plans; no trigger, function or policy change, a write to any of the three logs no event.
```

- [ ] **Step 4: Add smoke scenario 21**

In `scripts/hg-smoke.mjs` set `const TOTAL = 21`. Read scenario `'7 plan moves item'` first: the new scenario reuses its helpers `newItem`, `addPlan` and `must`, which are in scope for the rest of the `try` block. Put the new scenario directly after the block of scenario `'20 chat pictures'` (after its `passed++`), still inside the `try`:

```js
    scenario = '21 plan prompt and needs'
    {
      const oItem = await newItem({ status: 'parked' })
      const planA = await addPlan(oItem)
      const planB = await addPlan(oItem)
      const fresh = must(await sb.from('hg_plans').select('prompt, needs, hold').eq('id', planB).single(), 'read new plan')
      expect(fresh.prompt === null && fresh.hold === null && Array.isArray(fresh.needs) && fresh.needs.length === 0, `a new plan has prompt ${fresh.prompt}, hold ${fresh.hold} and needs ${JSON.stringify(fresh.needs)}`)
      const eventsOf = async () => must(await sb.from('hg_events').select('id').eq('item_id', oItem), 'events of the order item').length
      const before = await eventsOf()
      const itemBefore = must(await sb.from('hg_items').select('status, updated_at').eq('id', oItem).single(), 'read order item')
      must(await sb.from('hg_plans').update({ prompt: 'Lotuheiti: smoke', needs: [planA], hold: 'Stopp' }).eq('id', planB), 'write prompt, needs and hold')
      const row = must(await sb.from('hg_plans').select('prompt, needs, hold, status').eq('id', planB).single(), 'read plan back')
      expect(row.prompt === 'Lotuheiti: smoke' && row.hold === 'Stopp' && row.needs.length === 1 && row.needs[0] === planA, `prompt, hold and needs read back as ${row.prompt}, ${row.hold}, ${JSON.stringify(row.needs)}`)
      expect(row.status === 'todo', `a prompt write moved the plan to ${row.status}`)
      expect((await eventsOf()) === before, 'a prompt and needs write logged an event')
      const itemAfter = must(await sb.from('hg_items').select('status, updated_at').eq('id', oItem).single(), 'read order item again')
      expect(itemAfter.status === itemBefore.status && itemAfter.updated_at === itemBefore.updated_at, 'a prompt and needs write touched the item')
      must(await sb.from('hg_plans').update({ prompt: null, needs: [], hold: null }).eq('id', planB), 'clear prompt, needs and hold')
      const cleared = must(await sb.from('hg_plans').select('prompt, needs, hold').eq('id', planB).single(), 'read cleared plan')
      expect(cleared.prompt === null && cleared.hold === null && cleared.needs.length === 0, 'prompt, needs and hold did not clear')
    }
    passed++
```

If `newItem`, `addPlan` or `expect` are not in scope at that point (they are declared with `const` inside the scenario 7 block), move the new scenario to directly after the `passed++` of scenario 7 instead and keep the name `'21 plan prompt and needs'`.

- [ ] **Step 5: Run the smoke**

Run: `npm run smoke:hg`
Expected: `ok 21/21`.

- [ ] **Step 6: Commit**

```bash
git add supabase/migrations/0023_hg_plan_prompt_needs.sql supabase/migrations/README.md scripts/hg-smoke.mjs
git commit -m "feat(vinnubord): migration 0023, a plan carries a prompt and the plans it needs"
```

---

### Task 2: The rule on the web

**Files:**
- Create: `src/vinnubord/lib/planOrder.ts`
- Create: `src/vinnubord/lib/planOrder.test.ts`
- Modify: `src/vinnubord/lib/types.ts` (the `Plan` type)
- Modify: `src/vinnubord/lib/continuation.test.ts`, `src/vinnubord/lib/recent.test.ts`, `src/vinnubord/lib/layout.test.ts` (the `plan` fixture of each gains `prompt: null, needs: [], hold: null`)

**Interfaces:**
- Produces, all exported from `planOrder.ts`: `PlanState`, `OrderLine`, `NeedsProblem`, `hasPrompt(plan)`, `holdOf(plan)`, `planShort(name)`, `joinNames(names, and)`, `usesOrder(plans)`, `planStates(plans)`, `openPlans(plans)`, `nextPlan(plans)`, `orderLine(plans)`, `needsProblem(planId, needs, plans)`. Every function that takes `plans` takes the plans of ONE card in card order and keeps that order.
- Produces: `Plan` gains `prompt: string | null`, `needs: string[]` and `hold: string | null`. `PlanState` is `{ kind: 'done' } | { kind: 'building' } | { kind: 'open' } | { kind: 'waiting'; on: string[] } | { kind: 'held'; reason: string }`.

**Verification set (nothing else needs checking by the implementer):** `npx vitest run src/vinnubord/lib/planOrder.test.ts`, `npm run test`, `npm run build`.

- [ ] **Step 1: Extend the `Plan` type**

In `src/vinnubord/lib/types.ts`, in `export type Plan`, after `position: number`:

```ts
  // The build prompt of the plan, the plans of the same card that must be
  // done before it starts, and the reason it must not start yet (0023).
  // lib/planOrder.ts holds the rule.
  prompt: string | null
  needs: string[]
  hold: string | null
```

Add `prompt: null, needs: [], hold: null,` to the object literal of the `plan` fixture in `continuation.test.ts` (line 14), `recent.test.ts` (line 30) and `layout.test.ts` (line 76). `panel.test.ts` casts its fixture and needs no change.

- [ ] **Step 2: Write the failing tests**

`src/vinnubord/lib/planOrder.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import { hasPrompt, holdOf, joinNames, needsProblem, nextPlan, openPlans, orderLine, planShort, planStates, usesOrder } from './planOrder'
import type { Plan } from './types'

const plan = (id: string, over: Partial<Plan> = {}): Plan => ({
  id, created_at: null, project_id: 'pr', item_id: 'i1', name: `Plan ${id.toUpperCase()}: efni`, path: null,
  status: 'todo', position: 0, updated_at: '2026-12-09T00:00:00Z', prompt: `Lotuheiti: ${id}`, needs: [], hold: null, ...over,
})

// Áhættumat, round two: C needs A and B, D and E need B and C.
const round = (status: Partial<Record<string, Plan['status']>> = {}): Plan[] => [
  plan('a', { status: status.a ?? 'todo' }),
  plan('b', { status: status.b ?? 'todo' }),
  plan('c', { status: status.c ?? 'todo', needs: ['a', 'b'] }),
  plan('d', { status: status.d ?? 'todo', needs: ['b', 'c'] }),
  plan('e', { status: status.e ?? 'todo', needs: ['b', 'c'] }),
]
const kinds = (plans: Plan[]) => plans.map((p) => planStates(plans).get(p.id)?.kind)

describe('hasPrompt, planShort and joinNames', () => {
  it('a blank prompt is no prompt', () => {
    expect(hasPrompt(plan('a'))).toBe(true)
    expect(hasPrompt(plan('a', { prompt: null }))).toBe(false)
    expect(hasPrompt(plan('a', { prompt: ' \n ' }))).toBe(false)
  })
  it('the short name is the text before the first colon or comma', () => {
    expect(planShort('Plan A: aðgangur áhorfenda')).toBe('Plan A')
    expect(planShort('Plan B2b, gamla samþykktarfallið lagt niður')).toBe('Plan B2b')
    expect(planShort('Plan 4')).toBe('Plan 4')
    expect(planShort(': skrýtið')).toBe(': skrýtið')
  })
  it('joins one, two and three names', () => {
    expect(joinNames([], 'og')).toBe('')
    expect(joinNames(['A'], 'og')).toBe('A')
    expect(joinNames(['A', 'B'], 'og')).toBe('A og B')
    expect(joinNames(['A', 'B', 'C'], 'og')).toBe('A, B og C')
  })
})

describe('planStates', () => {
  it('a todo plan is open when it needs nothing or everything it needs is done', () => {
    expect(kinds(round())).toEqual(['open', 'open', 'waiting', 'waiting', 'waiting'])
    expect(kinds(round({ a: 'done', b: 'done' }))).toEqual(['done', 'done', 'open', 'waiting', 'waiting'])
    expect(kinds(round({ a: 'done', b: 'done', c: 'done' }))).toEqual(['done', 'done', 'done', 'open', 'open'])
  })
  it('a building plan is not done: what needs it waits, by short name in card order', () => {
    const plans = round({ a: 'building', b: 'done' })
    expect(kinds(plans)).toEqual(['building', 'done', 'waiting', 'waiting', 'waiting'])
    expect(planStates(plans).get('c')).toEqual({ kind: 'waiting', on: ['Plan A'] })
    expect(planStates(plans).get('d')).toEqual({ kind: 'waiting', on: ['Plan C'] })
    expect(planStates(round()).get('d')).toEqual({ kind: 'waiting', on: ['Plan B', 'Plan C'] })
  })
  it('a needed plan that is gone counts as done', () => {
    const plans = [plan('c', { needs: ['gone'] })]
    expect(planStates(plans).get('c')).toEqual({ kind: 'open' })
  })
  it('two plans that need each other both wait and nothing loops', () => {
    const plans = [plan('a', { needs: ['b'] }), plan('b', { needs: ['a'] })]
    expect(kinds(plans)).toEqual(['waiting', 'waiting'])
    expect(openPlans(plans)).toEqual([])
    expect(nextPlan(plans)).toBeNull()
    expect(orderLine(plans)).toBeNull()
    expect(needsProblem('a', ['b'], plans)).toBe('cycle')
  })
  it('a plan that names itself does not block itself', () => {
    expect(planStates([plan('a', { needs: ['a'] })]).get('a')).toEqual({ kind: 'open' })
  })
  it('a row without needs (an old cached row) reads as needing nothing', () => {
    const old = { ...plan('a'), needs: undefined } as unknown as Plan
    expect(planStates([old]).get('a')).toEqual({ kind: 'open' })
    expect(usesOrder([{ ...old, prompt: null }])).toBe(false)
  })
})

describe('usesOrder and orderLine', () => {
  it('a card that does not use the order has no line', () => {
    const plans = [plan('a', { prompt: null }), plan('b', { prompt: null })]
    expect(usesOrder(plans)).toBe(false)
    expect(orderLine(plans)).toBeNull()
  })
  it('a prompt or a needs entry on any plan is using the order', () => {
    expect(usesOrder([plan('a', { prompt: null }), plan('b')])).toBe(true)
    expect(usesOrder([plan('a', { prompt: null }), plan('b', { prompt: null, needs: ['a'] })])).toBe(true)
  })
  it('many: two or more plans are open', () => {
    expect(orderLine(round())).toEqual({ kind: 'many', names: ['Plan A', 'Plan B'] })
    expect(orderLine(round({ a: 'done', b: 'done', c: 'done' }))).toEqual({ kind: 'many', names: ['Plan D', 'Plan E'] })
  })
  it('one: a single plan is open and nothing is building', () => {
    expect(orderLine(round({ a: 'done', b: 'done' }))).toEqual({ kind: 'one', names: ['Plan C'] })
  })
  it('beside: a single plan is open while another is building', () => {
    expect(orderLine(round({ a: 'building' }))).toEqual({ kind: 'beside', names: ['Plan B'] })
  })
  it('no line when nothing is open', () => {
    expect(orderLine(round({ a: 'building', b: 'building' }))).toBeNull()
    expect(orderLine(round({ a: 'done', b: 'done', c: 'done', d: 'done', e: 'done' }))).toBeNull()
  })
  it('an open plan without a prompt is left out of the line', () => {
    const plans = round().map((p) => (p.id === 'a' ? { ...p, prompt: null } : p))
    expect(orderLine(plans)).toEqual({ kind: 'one', names: ['Plan B'] })
    expect(orderLine([plan('a', { prompt: null }), plan('b', { prompt: null, needs: ['a'] })])).toBeNull()
  })
})

describe('a stopped plan', () => {
  const stopped = round({ a: 'done', b: 'done' }).map((p) => (p.id === 'c' ? { ...p, hold: 'Fable lota uppfærir planið fyrst' } : p))

  it('is held with its reason whatever it needs, and is never open, next or in the line', () => {
    expect(planStates(stopped).get('c')).toEqual({ kind: 'held', reason: 'Fable lota uppfærir planið fyrst' })
    expect(openPlans(stopped)).toEqual([])
    expect(nextPlan(stopped)).toBeNull()
    expect(orderLine(stopped)).toBeNull()
    const early = round().map((p) => (p.id === 'c' ? { ...p, hold: 'Stopp' } : p))
    expect(planStates(early).get('c')).toEqual({ kind: 'held', reason: 'Stopp' })
  })
  it('what needs a stopped plan waits for it by name', () => {
    expect(planStates(stopped).get('d')).toEqual({ kind: 'waiting', on: ['Plan C'] })
  })
  it('a blank hold is no hold, and a hold alone is using the order', () => {
    expect(holdOf(plan('a', { hold: ' \n ' }))).toBeNull()
    expect(holdOf(plan('a', { hold: ' Stopp ' }))).toBe('Stopp')
    expect(planStates([plan('a', { hold: '  ' })]).get('a')).toEqual({ kind: 'open' })
    expect(usesOrder([plan('a', { prompt: null, hold: 'Bíður ákvörðunar' })])).toBe(true)
  })
  it('a building or done plan is never held', () => {
    expect(planStates([plan('a', { status: 'building', hold: 'x' })]).get('a')).toEqual({ kind: 'building' })
    expect(planStates([plan('a', { status: 'done', hold: 'x' })]).get('a')).toEqual({ kind: 'done' })
  })
})

describe('nextPlan', () => {
  it('is the first open plan with a prompt', () => {
    expect(nextPlan(round())?.id).toBe('a')
    expect(nextPlan(round({ a: 'building' }))?.id).toBe('b')
    const noPromptOnA = round().map((p) => (p.id === 'a' ? { ...p, prompt: null } : p))
    expect(nextPlan(noPromptOnA)?.id).toBe('b')
  })
  it('falls back to the first building plan with a prompt, then to none', () => {
    expect(nextPlan(round({ a: 'building', b: 'building' }))?.id).toBe('a')
    expect(nextPlan(round({ a: 'done', b: 'done', c: 'done', d: 'done', e: 'done' }))).toBeNull()
    expect(nextPlan([plan('a', { prompt: null })])).toBeNull()
  })
})

describe('needsProblem', () => {
  const plans = round()
  it('accepts an order without a cycle, and a plan that is not saved yet', () => {
    expect(needsProblem('c', ['a', 'b'], plans)).toBeNull()
    expect(needsProblem(null, ['a', 'e'], plans)).toBeNull()
    expect(needsProblem('a', [], plans)).toBeNull()
  })
  it('refuses an id that is no plan of the card', () => {
    expect(needsProblem('c', ['a', 'x'], plans)).toBe('unknown')
    expect(needsProblem(null, ['x'], plans)).toBe('unknown')
  })
  it('refuses the plan itself', () => {
    expect(needsProblem('c', ['c'], plans)).toBe('self')
  })
  it('refuses a cycle through one or more plans', () => {
    expect(needsProblem('a', ['c'], plans)).toBe('cycle')
    expect(needsProblem('b', ['e'], plans)).toBe('cycle')
  })
})
```

- [ ] **Step 3: Run the tests to see them fail**

Run: `npx vitest run src/vinnubord/lib/planOrder.test.ts`
Expected: FAIL, `./planOrder` cannot be resolved.

- [ ] **Step 4: Write `src/vinnubord/lib/planOrder.ts`**

The file is given whole, because `cli/lib/planOrder.mjs` (Task 3) is its copy line for line:

```ts
import type { Plan } from './types'

// The order of the plans of one card (spec 2026-12-09-prompt-a-hvert-plan).
// A plan names the plans of its card that must be done before it starts.
// Plans with no order between them may be built in parallel, so the planner
// writes every pair that must not run together as an order. A plan can also
// be stopped with a reason (hold), whatever it needs. Every function
// that takes plans takes the plans of ONE card, in card order, and keeps that
// order. cli/lib/planOrder.mjs is a copy, pinned by cli/lib/parity.test.mjs.

export type PlanState =
  | { kind: 'done' }
  | { kind: 'building' }
  | { kind: 'open' }
  | { kind: 'waiting'; on: string[] }
  | { kind: 'held'; reason: string }
export type OrderLine = { kind: 'one' | 'many' | 'beside'; names: string[] }
export type NeedsProblem = 'unknown' | 'self' | 'cycle'

type Row = Pick<Plan, 'id' | 'name' | 'status' | 'prompt' | 'needs' | 'hold'>

export function hasPrompt(plan: Pick<Plan, 'prompt'>): boolean {
  return typeof plan.prompt === 'string' && plan.prompt.trim() !== ''
}

// The reason a plan is stopped, or null. A blank hold is no hold.
export function holdOf(plan: Pick<Plan, 'hold'>): string | null {
  const reason = typeof plan.hold === 'string' ? plan.hold.trim() : ''
  return reason === '' ? null : reason
}

// "Plan A: aðgangur áhorfenda" is "Plan A", "Plan B2b, gamla fallið" is "Plan B2b".
export function planShort(name: string): string {
  return name.split(/[:,]/)[0].trim() || name.trim()
}

// "A", "A og B", "A, B og C".
export function joinNames(names: string[], and: string): string {
  if (names.length <= 1) return names.join('')
  return `${names.slice(0, -1).join(', ')} ${and} ${names[names.length - 1]}`
}

// A card uses the order when a plan of it has a prompt, needs another plan or
// is stopped.
export function usesOrder(plans: Row[]): boolean {
  return plans.some((p) => hasPrompt(p) || (p.needs ?? []).length > 0 || holdOf(p) !== null)
}

// A stopped plan is held whatever it needs. A needed id that is no plan of
// the card counts as done (the plan was deleted), and a plan that names
// itself does not block itself.
export function planStates(plans: Row[]): Map<string, PlanState> {
  const out = new Map<string, PlanState>()
  for (const p of plans) {
    if (p.status === 'done' || p.status === 'building') {
      out.set(p.id, { kind: p.status })
      continue
    }
    const reason = holdOf(p)
    if (reason !== null) {
      out.set(p.id, { kind: 'held', reason })
      continue
    }
    const needed = new Set(p.needs ?? [])
    const on = plans.filter((q) => q.id !== p.id && needed.has(q.id) && q.status !== 'done').map((q) => planShort(q.name))
    out.set(p.id, on.length > 0 ? { kind: 'waiting', on } : { kind: 'open' })
  }
  return out
}

export function openPlans<T extends Row>(plans: T[]): T[] {
  const states = planStates(plans)
  return plans.filter((p) => states.get(p.id)?.kind === 'open')
}

// The plan "Halda áfram" copies: the first open one with a prompt, else the
// first one building with a prompt (a session that resumes it).
export function nextPlan<T extends Row>(plans: T[]): T | null {
  return openPlans(plans).find(hasPrompt) ?? plans.find((p) => p.status === 'building' && hasPrompt(p)) ?? null
}

// The line above the plan list, only on a card that uses the order: the open
// plans that have a prompt. An open plan without one is never in the line.
export function orderLine(plans: Row[]): OrderLine | null {
  if (!usesOrder(plans)) return null
  const names = openPlans(plans).filter(hasPrompt).map((p) => planShort(p.name))
  if (names.length === 0) return null
  if (names.length > 1) return { kind: 'many', names }
  return { kind: plans.some((p) => p.status === 'building') ? 'beside' : 'one', names }
}

// Why a needs list is refused, or null. planId is null for a plan that is not
// saved yet, which cannot be in a cycle.
export function needsProblem(planId: string | null, needs: string[], plans: Row[]): NeedsProblem | null {
  const byId = new Map(plans.map((p) => [p.id, p]))
  if (needs.some((id) => !byId.has(id))) return 'unknown'
  if (planId === null) return null
  if (needs.includes(planId)) return 'self'
  const seen = new Set<string>()
  const stack = [...needs]
  while (stack.length > 0) {
    const id = stack.pop() as string
    if (id === planId) return 'cycle'
    if (seen.has(id)) continue
    seen.add(id)
    stack.push(...(byId.get(id)?.needs ?? []))
  }
  return null
}
```

- [ ] **Step 5: Run the tests**

Run: `npx vitest run src/vinnubord/lib/planOrder.test.ts`
Expected: PASS, every test.

Run: `npm run test` and `npm run build`
Expected: both green. Report the test count the run prints.

- [ ] **Step 6: Commit**

```bash
git add src/vinnubord/lib/planOrder.ts src/vinnubord/lib/planOrder.test.ts src/vinnubord/lib/types.ts src/vinnubord/lib/continuation.test.ts src/vinnubord/lib/recent.test.ts src/vinnubord/lib/layout.test.ts
git commit -m "feat(vinnubord): the order of a card's plans as one pure rule"
```

---

### Task 3: The rule in the CLI and the flag parsers

**Files:**
- Create: `cli/lib/planOrder.mjs`
- Modify: `cli/lib/parity.test.mjs` (one new `describe` at the end)
- Modify: `cli/lib/write.mjs` (two new exports after `parseKeywords`)
- Modify: `cli/lib/write.test.mjs` (one new `describe` at the end)

**Interfaces:**
- Consumes: `src/vinnubord/lib/planOrder.ts` from Task 2.
- Produces: `cli/lib/planOrder.mjs` with the same exported functions as the web file (no types).
- Produces, from `cli/lib/write.mjs`: `promptOf(text: string): string | null`, `parseNeeds(text: string, plans: {id: string}[]): string[]`, `parseHold(text: string): string | null` (all three throw an `Error` with one Icelandic line) and `guardStart(state: PlanState | undefined, force: boolean): { ok: true } | { ok: false, reason: string }`.

**Verification set (nothing else needs checking by the implementer):** `npx vitest run cli/lib/parity.test.mjs cli/lib/write.test.mjs`, `npm run test`.

- [ ] **Step 1: Write the failing tests**

At the end of `cli/lib/parity.test.mjs` (add the two imports at the top with the others: `import * as webOrder from '../../src/vinnubord/lib/planOrder.ts'` and `import * as cliOrder from './planOrder.mjs'`):

```js
describe('plan order parity with the web', () => {
  const p = (id, status, needs = [], prompt = `Lotuheiti: ${id}`, name = `Plan ${id.toUpperCase()}: efni`, hold = null) => ({ id, name, status, needs, prompt, hold })
  const STATES = ['todo', 'building', 'done']
  // Every status of a, b and c, with c needing a and b, d needing c, a plan
  // without a prompt, a missing id, a cycle and a self reference.
  const boards = []
  for (const a of STATES) for (const b of STATES) for (const c of STATES) {
    boards.push([p('a', a), p('b', b), p('c', c, ['a', 'b']), p('d', 'todo', ['c'])])
  }
  boards.push([p('a', 'todo', [], null), p('b', 'todo', [], null)])
  boards.push([p('a', 'todo', ['gone'])])
  boards.push([p('a', 'todo', ['b']), p('b', 'todo', ['a'])])
  boards.push([p('a', 'todo', ['a'], ' ', 'Plan A, með kommu')])
  // A stopped plan: open otherwise, waiting otherwise, building, and a blank hold.
  for (const hold of ['Fable lota uppfærir planið fyrst', '  ']) {
    boards.push([p('a', 'todo', [], 'Lotuheiti: a', 'Plan A: efni', hold), p('b', 'todo', ['a'])])
    boards.push([p('a', 'todo'), p('b', 'todo', ['a'], 'Lotuheiti: b', 'Plan B: efni', hold)])
    boards.push([p('a', 'building', [], 'Lotuheiti: a', 'Plan A: efni', hold), p('b', 'todo', [], null, 'Plan B: efni', hold)])
  }
  boards.push([])

  it('exports the same functions', () => {
    expect(Object.keys(cliOrder).sort()).toEqual(Object.keys(webOrder).sort())
  })

  it('every function agrees on every board', () => {
    for (const plans of boards) {
      expect([...cliOrder.planStates(plans)]).toEqual([...webOrder.planStates(plans)])
      expect(cliOrder.usesOrder(plans)).toBe(webOrder.usesOrder(plans))
      expect(cliOrder.openPlans(plans)).toEqual(webOrder.openPlans(plans))
      expect(cliOrder.nextPlan(plans)).toEqual(webOrder.nextPlan(plans))
      expect(cliOrder.orderLine(plans)).toEqual(webOrder.orderLine(plans))
      for (const one of plans) {
        expect(cliOrder.hasPrompt(one)).toBe(webOrder.hasPrompt(one))
        expect(cliOrder.holdOf(one)).toBe(webOrder.holdOf(one))
        expect(cliOrder.planShort(one.name)).toBe(webOrder.planShort(one.name))
        for (const needs of [[], ['a'], ['b'], ['c'], ['d'], ['a', 'b'], ['x']]) {
          expect(cliOrder.needsProblem(one.id, needs, plans)).toBe(webOrder.needsProblem(one.id, needs, plans))
          expect(cliOrder.needsProblem(null, needs, plans)).toBe(webOrder.needsProblem(null, needs, plans))
        }
      }
    }
    for (const names of [[], ['A'], ['A', 'B'], ['A', 'B', 'C']]) {
      expect(cliOrder.joinNames(names, 'og')).toBe(webOrder.joinNames(names, 'og'))
    }
  })
})
```

At the end of `cli/lib/write.test.mjs` (add `guardStart`, `parseHold`, `parseNeeds` and `promptOf` to the import from `./write.mjs`):

```js
describe('promptOf, parseNeeds, parseHold and guardStart', () => {
  const plans = [
    { id: '7aa5b1f1-0000-4000-8000-000000000001' },
    { id: '877733e1-0000-4000-8000-000000000002' },
    { id: '877733e1-0000-4000-8000-000000000003' },
    { id: 'ef99f797-0000-4000-8000-000000000004' },
  ]

  it('promptOf drops a byte order mark and reads a blank file as no prompt', () => {
    expect(promptOf('\uFEFFLotuheiti: Kennsla\n\nKeyrðu planið.\n')).toBe('Lotuheiti: Kennsla\n\nKeyrðu planið.\n')
    expect(promptOf('Lotuheiti: Kennsla')).toBe('Lotuheiti: Kennsla')
    expect(promptOf('')).toBeNull()
    expect(promptOf('\uFEFF \r\n\t')).toBeNull()
  })

  it('parseNeeds reads short and whole ids, with or without #, and keeps the order given', () => {
    expect(parseNeeds('ef99f797, #7aa5b1f1', plans)).toEqual([plans[3].id, plans[0].id])
    expect(parseNeeds(plans[1].id, plans)).toEqual([plans[1].id])
    expect(parseNeeds('EF99F797', plans)).toEqual([plans[3].id])
  })

  it('parseNeeds reads none as an empty list and names an id once', () => {
    expect(parseNeeds('none', plans)).toEqual([])
    expect(parseNeeds(' None ', plans)).toEqual([])
    expect(parseNeeds('7aa5b1f1,7aa5b1f1-0000', plans)).toEqual([plans[0].id])
  })

  it('parseNeeds knows only the plans of the card', () => {
    expect(() => parseNeeds('0c1d2e3f', plans)).toThrow('--needs: ekkert plan á þessu spjaldi byrjar á 0c1d2e3f.')
    expect(() => parseNeeds('7aa5b1f1,0c1d2e3f', plans)).toThrow('--needs: ekkert plan á þessu spjaldi byrjar á 0c1d2e3f.')
  })

  it('parseNeeds refuses a prefix of two plans, a short or odd token and an empty value', () => {
    expect(() => parseNeeds('877733e1', plans)).toThrow('--needs: 877733e1 á við fleiri en eitt plan á spjaldinu.')
    expect(() => parseNeeds('7aa5', plans)).toThrow('--needs: "7aa5" er ekki auðkenni plans (minnst 8 stafir).')
    expect(() => parseNeeds('Plan A', plans)).toThrow('--needs: "plan a" er ekki auðkenni plans (minnst 8 stafir).')
    expect(() => parseNeeds('', plans)).toThrow('--needs vantar gildi: auðkenni plana með kommu á milli, eða none.')
    expect(() => parseNeeds(' , ', plans)).toThrow('--needs vantar gildi: auðkenni plana með kommu á milli, eða none.')
  })

  it('parseHold reads a reason as one line, none as no hold, and refuses an empty or long one', () => {
    expect(parseHold('  Fable lota\n uppfærir planið fyrst ')).toBe('Fable lota uppfærir planið fyrst')
    expect(parseHold('none')).toBeNull()
    expect(parseHold(' NONE ')).toBeNull()
    expect(parseHold('x'.repeat(80))).toBe('x'.repeat(80))
    expect(() => parseHold(' ')).toThrow('--hold vantar ástæðu, eða none.')
    expect(() => parseHold('x'.repeat(81))).toThrow('Ástæða stöðvunar má mest vera 80 stafir.')
  })

  it('guardStart refuses a waiting or stopped plan unless forced', () => {
    expect(guardStart({ kind: 'open' }, false)).toEqual({ ok: true })
    expect(guardStart({ kind: 'building' }, false)).toEqual({ ok: true })
    expect(guardStart(undefined, false)).toEqual({ ok: true })
    expect(guardStart({ kind: 'waiting', on: ['Plan A', 'Plan B'] }, false)).toEqual({
      ok: false,
      reason: 'Planið bíður eftir Plan A og Plan B. Með --force byrjar það samt.',
    })
    expect(guardStart({ kind: 'held', reason: 'Fable lota uppfærir planið fyrst' }, false)).toEqual({
      ok: false,
      reason: 'Planið er stöðvað: Fable lota uppfærir planið fyrst. Taktu stöðvunina af með --hold none, eða notaðu --force.',
    })
    expect(guardStart({ kind: 'waiting', on: ['Plan A'] }, true)).toEqual({ ok: true })
    expect(guardStart({ kind: 'held', reason: 'Stopp' }, true)).toEqual({ ok: true })
  })
})
```

- [ ] **Step 2: Run them to see them fail**

Run: `npx vitest run cli/lib/parity.test.mjs cli/lib/write.test.mjs`
Expected: FAIL, `./planOrder.mjs` cannot be resolved and `promptOf` is not exported.

- [ ] **Step 3: Write `cli/lib/planOrder.mjs`**

Copy `src/vinnubord/lib/planOrder.ts` and remove only the TypeScript: the `import type` line, the three `export type` declarations (the first spans six lines), the `type Row` line, every parameter and return type, the two `<T extends Row>`, the `<string, PlanState>` and `<string>` type arguments, and `as string`. Replace the first comment block's last sentence with: `A copy of src/vinnubord/lib/planOrder.ts (ruling R3), pinned by parity.test.mjs.` Every function body stays character for character.

- [ ] **Step 4: Add `promptOf`, `parseNeeds`, `parseHold` and `guardStart` to `cli/lib/write.mjs`**

Add `import { joinNames } from './planOrder.mjs'` at the top of the file (it has no imports from `./lib` today, and `planOrder.mjs` imports nothing, so no cycle). Directly after `parseKeywords` the first two, and directly after `normalizeReason` (which defines `REASON_MAX` above it) the last two:

```js
// The prompt of a plan as read from a file. A leading byte order mark is
// dropped (the session title hook wants "Lotuheiti:" at the start of a line)
// and a blank text is no prompt.
export function promptOf(text) {
  const body = String(text ?? '').replace(/^\uFEFF/, '')
  return body.trim() === '' ? null : body
}

// --needs "7aa5b1f1,877733e1" or "none", against the plans of the card: full
// ids, each once, in the order given. An id is matched among these plans only,
// so a plan of another card is never accepted.
export function parseNeeds(text, plans) {
  const tokens = String(text ?? '').split(',').map((t) => t.trim().replace(/^#/, '').toLowerCase()).filter(Boolean)
  if (tokens.length === 0) throw new Error('--needs vantar gildi: auðkenni plana með kommu á milli, eða none.')
  if (tokens.length === 1 && tokens[0] === 'none') return []
  const out = []
  for (const token of tokens) {
    if (!/^[0-9a-f-]{8,36}$/.test(token)) throw new Error(`--needs: "${token}" er ekki auðkenni plans (minnst 8 stafir).`)
    const hits = plans.filter((p) => p.id.toLowerCase().startsWith(token))
    if (hits.length === 0) throw new Error(`--needs: ekkert plan á þessu spjaldi byrjar á ${token}.`)
    if (hits.length > 1) throw new Error(`--needs: ${token} á við fleiri en eitt plan á spjaldinu.`)
    if (!out.includes(hits[0].id)) out.push(hits[0].id)
  }
  return out
}

// --hold "ástæða" or "none": the reason a plan must not start yet, one line,
// at most REASON_MAX characters. null lifts the hold.
export function parseHold(text) {
  const reason = String(text ?? '').replace(/\s+/g, ' ').trim()
  if (reason === '') throw new Error('--hold vantar ástæðu, eða none.')
  if (reason.toLowerCase() === 'none') return null
  if (reason.length > REASON_MAX) throw new Error(`Ástæða stöðvunar má mest vera ${REASON_MAX} stafir.`)
  return reason
}

// plan set --status building: a plan that waits for another plan or is
// stopped is not started, so a session that began too early or with the wrong
// prompt stops at its first command. state is the plan's PlanState.
export function guardStart(state, force) {
  if (force || !state) return { ok: true }
  if (state.kind === 'waiting') return { ok: false, reason: `Planið bíður eftir ${joinNames(state.on, 'og')}. Með --force byrjar það samt.` }
  if (state.kind === 'held') {
    return { ok: false, reason: `Planið er stöðvað: ${state.reason}. Taktu stöðvunina af með --hold none, eða notaðu --force.` }
  }
  return { ok: true }
}
```

A token is lower cased before it is matched, so the message for `'Plan A'` quotes `plan a`, as the test expects.

- [ ] **Step 5: Run the tests**

Run: `npx vitest run cli/lib/parity.test.mjs cli/lib/write.test.mjs`
Expected: PASS.

Run: `npm run test`
Expected: green. Report the count.

- [ ] **Step 6: Commit**

```bash
git add cli/lib/planOrder.mjs cli/lib/parity.test.mjs cli/lib/write.mjs cli/lib/write.test.mjs
git commit -m "feat(cli): the plan order rule and the prompt and needs parsers"
```

---

### Task 4: The commands

**Files:**
- Modify: `cli/lib/ops.mjs` (`addPlan`, `setPlanStatus` becomes `updatePlan`, new `listPlans`)
- Modify: `cli/lib/commands.mjs` (the `plan` group, the imports)

**Interfaces:**
- Consumes: `promptOf`, `parseNeeds`, `parseHold`, `guardStart` from `./write.mjs`; `hasPrompt`, `needsProblem`, `planStates` from `./planOrder.mjs` (Task 3).
- Produces, from `ops.mjs`: `listPlans(client, itemId)` (rows of `hg_plans` of one item ordered by `position`, `created_at`, `id`), `addPlan(client, { projectId, itemId, name, path, status, prompt, needs, hold })`, `updatePlan(client, id, patch)`. `setPlanStatus` is removed (its only caller is `commands.mjs`).
- Produces the commands `plan add ... [--prompt-file f.txt] [--needs pid,pid] [--hold ".."]`, `plan set <pid> [--status ..] [--name ".."] [--path ..] [--prompt-file f.txt] [--needs pid,pid|none] [--hold ".."|none] [--force]`, `plan prompt <pid>`. `plan set --status building` is refused for a plan that waits or is stopped unless `--force` is given.

**Verification set (nothing else needs checking by the implementer):** `npm run test`, and the CLI walk in Step 4 against the live board `metta` on one scratch card, which the walk closes as dropped.

- [ ] **Step 1: Change `cli/lib/ops.mjs`**

- `addPlan`: the parameter object also takes `prompt`, `needs` and `hold`, and the insert sends `prompt: prompt ?? null, needs: needs ?? [], hold: hold ?? null`.
- Replace `setPlanStatus` with:

```js
// patch: any of status, name, path, prompt, needs, hold.
export async function updatePlan(client, id, patch) {
  const { data, error } = await client.from('hg_plans').update(patch).eq('id', id).select('*')
  if (error) fail('Gat ekki vistað planið', error)
  if (!data?.length) fail('Planið fannst ekki eða þú hefur ekki aðgang að því.')
  return data[0]
}

// The plans of one card, in card order.
export async function listPlans(client, itemId) {
  const { data, error } = await client
    .from('hg_plans')
    .select('*')
    .eq('item_id', itemId)
    .order('position')
    .order('created_at')
    .order('id')
  if (error) fail('Gat ekki sótt plön verksins', error)
  return data ?? []
}
```

- [ ] **Step 2: Change the `plan` group in `cli/lib/commands.mjs`**

In the import from `./ops.mjs` replace `setPlanStatus` with `updatePlan` and add `listPlans`. Add `import { hasPrompt, needsProblem, planStates } from './planOrder.mjs'`, and `guardStart`, `parseHold`, `parseNeeds` and `promptOf` to the import from `./write.mjs`. Above `const WRITE = {` add:

```js
const NEEDS_REFUSED = {
  unknown: '--needs nefnir plan sem er ekki á þessu spjaldi.',
  self: 'Plan getur ekki beðið eftir sjálfu sér.',
  cycle: '--needs fer í hring: plan sem beðið er eftir bíður þegar eftir þessu plani.',
}
```

Replace the whole `plan: { ... }` group with:

```js
  plan: {
    add: {
      usage: 'plan add <item> --name "Plan A" [--path docs/..] [--status todo|building|done] [--prompt-file f.txt] [--needs pid,pid] [--hold ".."]',
      args: 1,
      spec: { name: 'value', path: 'value', status: 'value', 'prompt-file': 'value', needs: 'value', hold: 'value' },
      async run(flags, [itemId]) {
        const name = need(flags, 'name')
        checkStatus(flags.status, PLAN_STATUSES, 'Staða plans')
        const prompt = flags['prompt-file'] !== undefined ? promptOf(readText(flags['prompt-file'])) : null
        const hold = flags.hold !== undefined ? parseHold(flags.hold) : null
        const { client, project } = await context(flags)
        const item = await findById(client, 'item', project.id, itemId)
        const needs = flags.needs !== undefined ? parseNeeds(flags.needs, await listPlans(client, item.id)) : []
        const plan = await addPlan(client, {
          projectId: project.id,
          itemId: item.id,
          name,
          path: flags.path !== undefined ? textOrNull(flags.path) : null,
          status: flags.status,
          prompt,
          needs,
          hold,
        })
        return { json: { ok: true, id: plan.id }, text: `Plan skráð #${shortId(plan.id)} á verk #${shortId(item.id)}.` }
      },
    },

    set: {
      usage:
        'plan set <pid> [--status todo|building|done] [--name ".."] [--path docs/..] [--prompt-file f.txt] [--needs pid,pid|none] [--hold ".."|none] [--force]',
      args: 1,
      spec: { status: 'value', name: 'value', path: 'value', 'prompt-file': 'value', needs: 'value', hold: 'value', force: 'bool' },
      async run(flags, [pid]) {
        const patch = {}
        if (flags.status !== undefined) {
          checkStatus(need(flags, 'status'), PLAN_STATUSES, 'Staða plans')
          patch.status = flags.status
        }
        if (flags.name !== undefined) patch.name = need(flags, 'name')
        if (flags.path !== undefined) patch.path = textOrNull(flags.path)
        if (flags['prompt-file'] !== undefined) patch.prompt = promptOf(readText(flags['prompt-file']))
        if (flags.hold !== undefined) patch.hold = parseHold(flags.hold)
        if (flags.needs === undefined && Object.keys(patch).length === 0) {
          throw new Error('Ekkert að breyta: gefðu --status, --name, --path, --prompt-file, --needs eða --hold.')
        }
        const { client, project } = await context(flags)
        const plan = await findById(client, 'plan', project.id, pid)
        const starts = patch.status === 'building' && plan.status !== 'building'
        if (flags.needs !== undefined || starts) {
          const plans = await listPlans(client, plan.item_id)
          if (flags.needs !== undefined) {
            const needs = parseNeeds(flags.needs, plans)
            const problem = needsProblem(plan.id, needs, plans)
            if (problem) throw new Error(NEEDS_REFUSED[problem])
            patch.needs = needs
          }
          if (starts) {
            // The plan as this command leaves it, still not started.
            const after = plans.map((p) => (p.id === plan.id ? { ...p, ...patch, status: plan.status } : p))
            const guard = guardStart(planStates(after).get(plan.id), flags.force === true)
            if (!guard.ok) throw new Error(guard.reason)
          }
        }
        const updated = await updatePlan(client, plan.id, patch)
        return {
          json: { ok: true, id: updated.id },
          text: `Plan #${shortId(updated.id)}: ${oneLine(updated.name)}, ${PLAN_NAMES[updated.status]}.`,
        }
      },
    },

    prompt: {
      usage: 'plan prompt <pid>',
      args: 1,
      spec: {},
      async run(flags, [pid]) {
        const { client, project } = await context(flags)
        const plan = await findById(client, 'plan', project.id, pid)
        if (!hasPrompt(plan)) throw new Error('Planið ber ekkert prompt.')
        return { json: { ok: true, id: plan.id, prompt: plan.prompt }, text: plan.prompt }
      },
    },
  },
```

- [ ] **Step 3: Run the tests**

Run: `npm run test`
Expected: green (no test names `setPlanStatus`; if one does, change it to `updatePlan` with `{ status }`).

- [ ] **Step 4: The CLI walk**

In the worktree, in Git Bash. Each line is one command. `H` stands for `node cli/huginn.mjs` and every command carries `--project metta`.

```bash
H="node cli/huginn.mjs"
printf 'Lotuheiti: Prófun: röð plana, plan A\n\nKeyrðu planið.\n' > "$TEMP/hg-walk-a.txt"
printf '\xEF\xBB\xBFLotuheiti: Prófun: röð plana, plan B\n' > "$TEMP/hg-walk-b.txt"
: > "$TEMP/hg-walk-empty.txt"
ITEM=$($H item create --project metta --title "Prófun: röð plana" --status parked --json | node -e "process.stdin.on('data',d=>console.log(JSON.parse(d).id))")
A=$($H plan add $ITEM --project metta --name "Plan A: fyrst" --prompt-file "$TEMP/hg-walk-a.txt" --json | node -e "process.stdin.on('data',d=>console.log(JSON.parse(d).id))")
B=$($H plan add $ITEM --project metta --name "Plan B: svo" --needs ${A:0:8} --json | node -e "process.stdin.on('data',d=>console.log(JSON.parse(d).id))")
$H plan prompt $A --project metta
$H plan prompt $B --project metta
$H plan set $B --project metta --prompt-file "$TEMP/hg-walk-b.txt"
$H plan prompt $B --project metta | head -c 9 | od -c | head -1
$H plan set $A --project metta --needs ${B:0:8}
$H plan set $A --project metta --needs ${A:0:8}
$H plan set $A --project metta --needs 0c1d2e3f
$H plan set $A --project metta
$H plan set $B --project metta --needs none --name "Plan B: nýtt nafn"
$H plan set $B --project metta --prompt-file "$TEMP/hg-walk-empty.txt"
$H plan prompt $B --project metta
$H plan set $B --project metta --needs ${A:0:8} --hold "Fable lota uppfærir planið fyrst"
$H plan set $B --project metta --status building
$H plan set $B --project metta --hold none
$H plan set $B --project metta --status building
$H plan set $B --project metta --status building --force
$H item close $ITEM --project metta --dropped
```

Expected, in order: the two ids are captured; `plan prompt $A` prints the two lines of the file; the first `plan prompt $B` fails with `Villa: Planið ber ekkert prompt.` and exit code 1; after `plan set --prompt-file` the `od` line starts `L   o   t   u   h   e   i   t   i` (no byte order mark); `--needs ${B:0:8}` on A fails with `--needs fer í hring: ...`; `--needs ${A:0:8}` on A fails with `Plan getur ekki beðið eftir sjálfu sér.`; `--needs 0c1d2e3f` fails with `--needs: ekkert plan á þessu spjaldi byrjar á 0c1d2e3f.`; the bare `plan set` fails with `Ekkert að breyta: ...`; the rename prints `Plan #...: Plan B: nýtt nafn, Á eftir.`; the last `plan prompt $B` fails again with `Planið ber ekkert prompt.`; with the hold the first `--status building` on B fails with `Planið er stöðvað: Fable lota uppfærir planið fyrst. ...`; after `--hold none` the second fails with `Planið bíður eftir Plan A. Með --force byrjar það samt.`; with `--force` it prints `Plan #...: Plan B: nýtt nafn, Í byggingu.`; the card closes as Hætt við. Report each line's result. If `item create` needs other flags on this board (a module), read `cli/README.md` and add them.

- [ ] **Step 5: Commit**

```bash
git add cli/lib/ops.mjs cli/lib/commands.mjs
git commit -m "feat(cli): plan add and plan set write a prompt and needs, plan prompt prints it"
```

---

### Task 5: The mirror

**Files:**
- Modify: `cli/lib/mirror.mjs` (`planBlock`, the `## Plön` part of `renderItemMd`, `boardWarnings`, one import)
- Modify: `cli/lib/mirror.test.mjs`

**Interfaces:**
- Consumes: `hasPrompt`, `joinNames`, `orderLine`, `planShort`, `planStates`, `usesOrder` from `./planOrder.mjs`.
- Produces in `item.md` only: `- Auðkenni: <8 stafir>` on every plan block; on a card that uses the order the line `Má byggja núna...` under `## Plön`, `- Röð: ...` or `- Stöðvað: <ástæða>` on a todo plan, `- Prompt: skráð, huginn plan prompt <8 stafir>` on a plan with a prompt and `- Prompt: vantar` on an open plan without one. `saga.md` is unchanged.
- Produces one new `sync` warning from `boardWarnings`: an open card that uses the order and has an open plan without a prompt.

**Verification set (nothing else needs checking by the implementer):** `npx vitest run cli/lib/mirror.test.mjs`, `npm run test`.

- [ ] **Step 1: Write the failing tests**

In `cli/lib/mirror.test.mjs`, a new `describe` after `describe('renderItemMd', ...)`. Read the fixtures at the top of the file and inside `renderItemMd`'s describe first and reuse `item(...)` and `participants`; a plan row here is a plain object:

```js
describe('the order of plans in item.md', () => {
  const it1 = item('i1', { status: 'ready' })
  const pl = (id, extra = {}) => ({
    id: `${id}000000-0000-4000-8000-000000000000`, item_id: 'i1', project_id: 'pr', name: `Plan ${id[0].toUpperCase()}: efni`,
    path: null, status: 'todo', position: 0, created_at: '2026-12-09T09:00:00+00:00', prompt: null, needs: [], ...extra,
  })
  const A = pl('aa', { position: 0, prompt: 'Lotuheiti: a\n\nLEYNDUR TEXTI A' })
  const B = pl('bb', { position: 1, prompt: 'Lotuheiti: b' })
  const C = pl('cc', { position: 2, prompt: 'Lotuheiti: c', needs: [A.id, B.id] })
  const render = (plans) => renderItemMd(it1, plans, [], [], [], participants)

  it('prints the line, the state of each todo plan and where its prompt is', () => {
    const md = render([A, B, C])
    expect(md).toContain('## Plön\n\nMá byggja núna, samhliða: Plan A og Plan B.\n\n### Plan A: efni\n\n- Auðkenni: aa000000\n- Staða: Á eftir\n- Röð: má byggja núna\n- Prompt: skráð, huginn plan prompt aa000000\n')
    expect(md).toContain('### Plan C: efni\n\n- Auðkenni: cc000000\n- Staða: Á eftir\n- Röð: bíður Plan A og Plan B\n- Prompt: skráð, huginn plan prompt cc000000\n')
  })

  it('never prints the prompt text', () => {
    expect(render([A, B, C])).not.toContain('LEYNDUR TEXTI A')
  })

  it('a building plan has no order line, and the line says beside when one plan is open', () => {
    const md = render([{ ...A, status: 'building' }, B, C])
    expect(md).toContain('## Plön\n\nMá byggja núna, samhliða því sem er í byggingu: Plan B.\n\n### Plan A: efni\n\n- Auðkenni: aa000000\n- Staða: Í byggingu\n- Prompt: skráð, huginn plan prompt aa000000\n')
  })

  it('one open plan and nothing building', () => {
    const md = render([{ ...A, status: 'done' }, { ...B, status: 'done' }, C])
    expect(md).toContain('## Plön\n\nMá byggja núna: Plan C.\n\n### Plan C: efni\n\n- Auðkenni: cc000000\n- Staða: Á eftir\n- Röð: má byggja núna\n')
    expect(md).not.toContain('huginn plan prompt aa000000')
  })

  it('a card that does not use the order gains only the id line', () => {
    const md = render([{ ...A, prompt: null }, { ...B, prompt: null }])
    expect(md).toContain('## Plön\n\n### Plan A: efni\n\n- Auðkenni: aa000000\n- Staða: Á eftir\n\n### Plan B: efni\n\n- Auðkenni: bb000000\n- Staða: Á eftir\n')
    expect(md).not.toContain('Má byggja núna')
    expect(md).not.toContain('Röð:')
    expect(md).not.toContain('Prompt:')
  })

  it('a stopped plan says why and offers no order line', () => {
    const md = render([{ ...A, status: 'done' }, { ...B, status: 'done' }, { ...C, hold: 'Fable lota uppfærir planið fyrst' }])
    expect(md).toContain('## Plön\n\n### Plan C: efni\n\n- Auðkenni: cc000000\n- Staða: Á eftir\n- Stöðvað: Fable lota uppfærir planið fyrst\n- Prompt: skráð, huginn plan prompt cc000000\n')
    expect(md).not.toContain('Má byggja núna')
    expect(md).not.toContain('Röð:')
  })

  it('an open plan without a prompt says the prompt is missing and is not in the line', () => {
    const md = render([A, { ...B, prompt: null }, C])
    expect(md).toContain('## Plön\n\nMá byggja núna: Plan A.\n\n')
    expect(md).toContain('### Plan B: efni\n\n- Auðkenni: bb000000\n- Staða: Á eftir\n- Röð: má byggja núna\n- Prompt: vantar\n')
  })

  it('saga.md keeps its plan block as it was', () => {
    const saga = renderSagaMd(it1, [{ ...A, status: 'done' }], [], [], participants)
    expect(saga).toContain('### Plan A: efni\n\n- Staða: Lokið\n')
    expect(saga).not.toContain('Auðkenni: aa000000')
  })
})
```

And in `describe('boardWarnings', ...)`, with that describe's own helpers (read them first: `board(items, extra)` builds the data, and the plans go in as `{ plans: [...] }` beside `actions` and `questions`; if `board` does not pass `plans` through, add it there):

```js
  it('warns about an open plan without a prompt on a card that uses the order', () => {
    const pl = (id, extra = {}) => ({ id, item_id: 'i05', name: `Plan ${id.toUpperCase()}: efni`, status: 'todo', position: 0, prompt: null, needs: [], hold: null, ...extra })
    const ready = item('i05', { status: 'ready' })
    const warn = 'Spjaldið "Verk i05" #i05: Plan B má byggja en ber ekkert prompt. Skrifaðu það með plan set --prompt-file, eða stöðvaðu planið með --hold.'
    expect(boardWarnings(board([ready], { plans: [pl('a', { prompt: 'Lotuheiti: a' }), pl('b', { position: 1 })] }), today)).toEqual([warn])
    // Not on a card that does not use the order, not for a waiting or stopped plan, not on a parked or closed card.
    expect(boardWarnings(board([ready], { plans: [pl('a'), pl('b', { position: 1 })] }), today)).toEqual([])
    expect(boardWarnings(board([ready], { plans: [pl('a', { prompt: 'Lotuheiti: a' }), pl('b', { position: 1, needs: ['a'] })] }), today)).toEqual([])
    expect(boardWarnings(board([ready], { plans: [pl('a', { prompt: 'Lotuheiti: a' }), pl('b', { position: 1, hold: 'Stopp' })] }), today)).toEqual([])
    const parked = item('i05', { status: 'parked' })
    expect(boardWarnings(board([parked], { plans: [pl('a', { prompt: 'Lotuheiti: a' }), pl('b', { position: 1 })] }), today)).toEqual([])
    const done = item('i05', { status: 'done', closed_at: '2026-10-30T10:00:00+00:00' })
    expect(boardWarnings(board([done], { plans: [pl('a', { prompt: 'Lotuheiti: a' }), pl('b', { position: 1 })] }), today)).toEqual([])
  })
```

If `today` is not a name in that describe, use the day string its other tests pass (`'2026-10-31'`).

Existing tests that assert the lines of a plan block in `item.md` (search the file for `- Staða: Á eftir` and `- Staða: Í byggingu`) gain the `- Auðkenni: <id>` line before `- Staða:`: update each expectation to the new block. Expectations on `saga.md` stay as they are.

- [ ] **Step 2: Run them to see them fail**

Run: `npx vitest run cli/lib/mirror.test.mjs`
Expected: the new tests FAIL (no `Auðkenni` line).

- [ ] **Step 3: Change `cli/lib/mirror.mjs`**

Add `import { hasPrompt, joinNames, orderLine, planStates, usesOrder } from './planOrder.mjs'`. Near the other constants:

```js
const ORDER_LINE = {
  one: 'Má byggja núna',
  many: 'Má byggja núna, samhliða',
  beside: 'Má byggja núna, samhliða því sem er í byggingu',
}
```

`planBlock(plan, rulings, open = null)`: `open` is given only by `renderItemMd`, as `{ state }` where `state` is the plan's `PlanState` on a card that uses the order and `null` on any other card. When `open` is given the block prints, in this order: `- Auðkenni: ${shortId(plan.id)}` before the `- Staða:` line; after the `- Slóð:` line `- Röð: má byggja núna` for `state.kind === 'open'`, `- Röð: bíður ${joinNames(state.on, 'og')}` for `'waiting'` or `- Stöðvað: ${oneLine(state.reason)}` for `'held'`; then, when `state` is not null, `- Prompt: skráð, huginn plan prompt ${shortId(plan.id)}` if `hasPrompt(plan)`, else `- Prompt: vantar` if `state.kind === 'open'`. Without `open` (the call in `renderSagaMd`) the block is exactly as today.

In `boardWarnings`, inside the loop over the items and independent of the existing `if` and `else if`: for an item that `isOpen` and is not `parked`, take its plans in card order (`plansOf(item, data.plans ?? [])`), and when `usesOrder` holds for them push, for every plan whose state is `open` and that has no prompt, `` `${card(item)}: ${planShort(plan.name)} má byggja en ber ekkert prompt. Skrifaðu það með plan set --prompt-file, eða stöðvaðu planið með --hold.` ``. The existing `continue` statements inside the first branch skip the rest of the loop body, so put the new check before that `if`.

In `renderItemMd`, in the `if (itemPlans.length)` block: compute `const states = usesOrder(itemPlans) ? planStates(itemPlans) : null` and `const line = orderLine(itemPlans)`; after `lines.push('## Plön', '')` push `` `${ORDER_LINE[line.kind]}: ${joinNames(line.names, 'og')}.` `` and `''` when `line` is not null; and call `planBlock(plan, rulings, { state: states?.get(plan.id) ?? null })` for the plans that are not done. The "Lokin plön" lines stay as they are.

- [ ] **Step 4: Run the tests**

Run: `npx vitest run cli/lib/mirror.test.mjs`, then `npm run test`
Expected: green. Report the count.

- [ ] **Step 5: Commit**

```bash
git add cli/lib/mirror.mjs cli/lib/mirror.test.mjs
git commit -m "feat(cli): item.md shows the id of a plan, its place in the order and where its prompt is"
```

---

### Task 6: The web

**Files:**
- Modify: `src/vinnubord/lib/continuation.ts`, `src/vinnubord/lib/continuation.test.ts`
- Modify: `src/vinnubord/components/panel/PlanList.tsx`
- Modify: `src/vinnubord/components/panel/StatusTab.tsx` (`ResumeButton`, the `PlanList` call)
- Modify: `src/vinnubord/vinnubord.css`
- Modify: `src/shared/i18n/locales/en.json`, `src/shared/i18n/locales/is.json`

**Interfaces:**
- Consumes: `hasPrompt`, `joinNames`, `nextPlan`, `orderLine`, `planShort`, `planStates`, `usesOrder`, `PlanState` from `lib/planOrder` (Task 2).
- Produces: `buildContinuationPrompt(item: Item, prompt?: string | null): string` (the second argument replaces `item.next_prompt` when it is given) and `resumePrompt(item: Item, plans: Plan[]): { prompt: string | null; plan: Plan | null }`.

**Verification set (nothing else needs checking by the implementer):** `npx vitest run src/vinnubord/lib/continuation.test.ts`, `npm run test`, `npm run build`. The browser walk is Task 7.

- [ ] **Step 1: Write the failing tests**

In `src/vinnubord/lib/continuation.test.ts` add `resumePrompt` to the import and, at the end:

```ts
describe('the prompt of a plan', () => {
  const open = plan({ id: 'pa', name: 'Plan A: fyrst', prompt: 'Lotuheiti: a' })
  const waiting = plan({ id: 'pb', name: 'Plan B: svo', prompt: 'Lotuheiti: b', needs: ['pa'], position: 1 })

  it('buildContinuationPrompt takes a prompt in place of the card\'s own', () => {
    const out = buildContinuationPrompt(item({ next_prompt: 'gamalt' }), 'Lotuheiti: a')
    expect(out.split('\n')[0]).toBe('Huginn verk #1a2b3c4d: Titill')
    expect(out.endsWith('\n\nLotuheiti: a')).toBe(true)
    expect(out).not.toContain('gamalt')
  })
  it('buildContinuationPrompt without a second argument is as before', () => {
    expect(buildContinuationPrompt(item({ next_prompt: 'gamalt' })).endsWith('\n\ngamalt')).toBe(true)
    expect(buildContinuationPrompt(item({ next_prompt: 'gamalt' }), null)).not.toContain('gamalt')
  })
  it('the next plan wins over a prompt left on the card', () => {
    expect(resumePrompt(item({ next_prompt: 'gamalt' }), [open, waiting])).toEqual({ prompt: 'Lotuheiti: a', plan: open })
  })
  it('a building plan is resumed when nothing is open', () => {
    const building = { ...open, status: 'building' as const }
    expect(resumePrompt(item(), [building, waiting])).toEqual({ prompt: 'Lotuheiti: a', plan: building })
  })
  it('without a plan prompt the card\'s own prompt is used', () => {
    const bare = plan({ id: 'pa' })
    expect(resumePrompt(item({ next_prompt: 'spjaldið' }), [bare])).toEqual({ prompt: 'spjaldið', plan: null })
    expect(resumePrompt(item(), [bare])).toEqual({ prompt: null, plan: null })
    expect(resumePrompt(item({ next_prompt: '  ' }), [])).toEqual({ prompt: null, plan: null })
  })
})
```

- [ ] **Step 2: Run them to see them fail**

Run: `npx vitest run src/vinnubord/lib/continuation.test.ts`
Expected: FAIL, `resumePrompt` is not exported.

- [ ] **Step 3: Change `src/vinnubord/lib/continuation.ts`**

- `buildContinuationPrompt(item: Item, prompt: string | null = item.next_prompt): string`: the last line reads `prompt` in place of `item.next_prompt`.
- New, after it:

```ts
// What "Halda áfram" copies. The next plan's own prompt wins over a prompt on
// the card: the 0009 trigger clears the card's prompt only when a finished
// plan moves the card, so beside a building plan a spent prompt stays there.
export function resumePrompt(item: Item, plans: Plan[]): { prompt: string | null; plan: Plan | null } {
  const plan = nextPlan(plans)
  if (plan) return { prompt: plan.prompt, plan }
  const own = item.next_prompt && item.next_prompt.trim() !== '' ? item.next_prompt : null
  return { prompt: own, plan: null }
}
```

with `import { nextPlan } from './planOrder'`. `plans` is the card's plans in card order.

Run: `npx vitest run src/vinnubord/lib/continuation.test.ts`
Expected: PASS.

- [ ] **Step 4: The strings**

In `en.json` under `vinnubord.panel`, after `"resumeHint"`:

```json
      "resumeHintPlan": "Copies the prompt of {{name}}.",
      "planAnd": "and",
      "planNowOne": "Can be built now: {{names}}.",
      "planNowMany": "Can be built now, in parallel: {{names}}.",
      "planNowBeside": "Can be built now, beside what is building: {{names}}.",
      "planOpen": "Can be built now",
      "planWaits": "Waits for: {{names}}",
      "planHeld": "Stopped: {{reason}}",
      "planNoPrompt": "No prompt yet",
      "planCopyPrompt": "Copy prompt",
```

Run `npm run translate`, then set the Icelandic values in `is.json` to exactly these, whatever the script wrote:

| Key | Icelandic |
| --- | --- |
| `resumeHintPlan` | `Afritar prompt fyrir {{name}}.` |
| `planAnd` | `og` |
| `planNowOne` | `Má byggja núna: {{names}}.` |
| `planNowMany` | `Má byggja núna, samhliða: {{names}}.` |
| `planNowBeside` | `Má byggja núna, samhliða því sem er í byggingu: {{names}}.` |
| `planOpen` | `Má byggja núna` |
| `planWaits` | `Bíður: {{names}}` |
| `planHeld` | `Stöðvað: {{reason}}` |
| `planNoPrompt` | `Prompt vantar` |
| `planCopyPrompt` | `Afrita prompt` |

- [ ] **Step 5: `PlanList.tsx`**

Replace the file with:

```tsx
import { useTranslation } from 'react-i18next'
import { buildContinuationPrompt } from '../../lib/continuation'
import { hasPrompt, joinNames, orderLine, planStates, usesOrder, type OrderLine, type PlanState } from '../../lib/planOrder'
import { PLAN_STATUS_NAMES } from '../../lib/status'
import type { Item, Plan, Ruling } from '../../lib/types'
import { CopyButton, useCopy } from '../CopyButton'
import { RulingList } from './RulingList'

type Props = {
  item: Item
  plans: Plan[]
  rulings: Ruling[]
}

const NOW_KEY: Record<OrderLine['kind'], string> = {
  one: 'vinnubord.panel.planNowOne',
  many: 'vinnubord.panel.planNowMany',
  beside: 'vinnubord.panel.planNowBeside',
}

// The item's plans in order, the status of each, its repo path to copy and
// its rulings folded away underneath. On a card that uses the order
// (lib/planOrder.ts) one line above the list says which plans may be built
// now, and each plan says whether it may be built or what it waits for and
// offers its own prompt to copy.
export function PlanList({ item, plans, rulings }: Props) {
  const { t } = useTranslation()
  const sorted = [...plans].sort((a, b) => a.position - b.position)
  const states = usesOrder(sorted) ? planStates(sorted) : null
  const line = orderLine(sorted)
  const and = t('vinnubord.panel.planAnd')
  return (
    <>
      {line && <p className="hg-plan-now">{t(NOW_KEY[line.kind], { names: joinNames(line.names, and) })}</p>}
      <ul className="hg-pn-list">
        {sorted.map((plan) => {
          const own = rulings.filter((r) => r.plan_id === plan.id)
          const state = states?.get(plan.id) ?? null
          return (
            <li key={plan.id} className={`hg-plan hg-plan-${plan.status}`}>
              <div className="hg-plan-row">
                <span className="hg-plan-name">{plan.name}</span>
                <span className="hg-pill">{PLAN_STATUS_NAMES[plan.status]}</span>
              </div>
              {plan.path && (
                <div className="hg-path">
                  <code>{plan.path}</code>
                  <CopyButton text={plan.path} what={t('vinnubord.panel.copyOf.planPath')} />
                </div>
              )}
              {state && <PlanOrder item={item} plan={plan} state={state} and={and} />}
              {own.length > 0 && (
                <details className="hg-details">
                  <summary>{t('vinnubord.panel.rulings', { count: own.length })}</summary>
                  <RulingList rulings={own} />
                </details>
              )}
            </li>
          )
        })}
      </ul>
    </>
  )
}

// One line under the path: "Má byggja núna", "Prompt vantar", "Bíður: Plan B"
// or "Stöðvað: <ástæða>", and the button that copies the plan's prompt. A
// waiting or stopped plan has no button, so a plan that must wait is not
// started by one click. A done plan has no line.
function PlanOrder({ item, plan, state, and }: { item: Item; plan: Plan; state: PlanState; and: string }) {
  const { t } = useTranslation()
  const { state: copied, copy } = useCopy()
  const canCopy = (state.kind === 'open' || state.kind === 'building') && hasPrompt(plan)
  if (state.kind === 'done' || (state.kind === 'building' && !canCopy)) return null
  return (
    <div className="hg-plan-order">
      {state.kind === 'open' && canCopy && <span className="hg-plan-open">{t('vinnubord.panel.planOpen')}</span>}
      {state.kind === 'open' && !canCopy && <span className="hg-pn-muted">{t('vinnubord.panel.planNoPrompt')}</span>}
      {state.kind === 'waiting' && (
        <span className="hg-pn-muted">{t('vinnubord.panel.planWaits', { names: joinNames(state.on, and) })}</span>
      )}
      {state.kind === 'held' && <span className="hg-plan-held">{t('vinnubord.panel.planHeld', { reason: state.reason })}</span>}
      {canCopy && (
        <button type="button" className="hg-btn hg-plan-copy" onClick={() => void copy(buildContinuationPrompt(item, plan.prompt))}>
          {copied === 'ok' ? t('vinnubord.panel.copied') : copied === 'fail' ? t('vinnubord.panel.copyFailed') : t('vinnubord.panel.planCopyPrompt')}
        </button>
      )}
      <span className="hg-sr" role="status">
        {copied === 'ok' ? t('vinnubord.panel.copied') : ''}
      </span>
    </div>
  )
}
```

- [ ] **Step 6: `StatusTab.tsx`**

- The `PlanList` call becomes `<PlanList item={item} plans={plans} rulings={rulings} />`.
- Imports: `import { buildContinuationPrompt, resumeCommand, resumePrompt } from '../../lib/continuation'` and `import { planShort } from '../../lib/planOrder'`.
- In `ResumeButton`: compute the card's plans once in card order, `const plans = data.plans.filter((p) => p.item_id === item.id).sort((a, b) => a.position - b.position)`, pass `plans` to `resumeCommand`, and `const next = resumePrompt(item, plans)`. The button copies `buildContinuationPrompt(item, next.prompt)`. The hint line `{t('vinnubord.panel.resumeHint')}` becomes `{next.plan ? t('vinnubord.panel.resumeHintPlan', { name: planShort(next.plan.name) }) : t('vinnubord.panel.resumeHint')}`. Nothing else in the component changes.

- [ ] **Step 7: `vinnubord.css`**

In the token list on `:root`, after `--hg-resume-note-w: 160px;`:

```css
  --hg-plan-now-margin: 0 0 10px;
  --hg-plan-order-margin: 8px;
  --hg-plan-order-gap: 12px;
```

After the rule `.hg-plan-building .hg-pill { color: var(--hg-gold); }`:

```css
.hg-plan-now { margin: var(--hg-plan-now-margin); font-size: var(--hg-pn-small-size); font-weight: 700; color: var(--hg-ink-2); }
.hg-plan-order {
  display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: var(--hg-plan-order-gap);
  margin-top: var(--hg-plan-order-margin); font-size: var(--hg-pn-small-size);
}
.hg-plan-open { font-weight: 700; color: var(--hg-teal); }
.hg-plan-held { min-width: 0; font-weight: 700; color: var(--hg-gold); overflow-wrap: anywhere; }
.hg-plan-copy { margin-left: auto; }
```

- [ ] **Step 8: Verify and commit**

Run: `npm run test` and `npm run build`
Expected: both green. Report the test count.

```bash
git add src/vinnubord/lib/continuation.ts src/vinnubord/lib/continuation.test.ts src/vinnubord/components/panel/PlanList.tsx src/vinnubord/components/panel/StatusTab.tsx src/vinnubord/vinnubord.css src/shared/i18n/locales/en.json src/shared/i18n/locales/is.json
git commit -m "feat(vinnubord): a card says which plans may be built now and each plan offers its prompt"
```

---

### Task 7: The walk and docs

**Files:**
- Modify: `cli/README.md`
- Modify: `CLAUDE.md`
- Create: `docs/progress/NN-prompt-a-hvert-plan.md` (NN is the next free number in `docs/progress/`)

**Verification set (nothing else needs checking by the implementer):** the walk below on the route `/p/metta` of a local preview at 1366 by 900 and at 390 by 844, as the smoke user, on one scratch card the walk makes and drops; `npm run test`; `npm run build`.

- [ ] **Step 1: The walk**

`npm run build`, then `npm run preview` in the background. Make the scratch card with the CLI as in Task 4, Step 4 (same `H`, same two prompt files): a card "Prófun: röð plana" with status `ready` and four plans: "Plan A: fyrst" with the prompt of `hg-walk-a.txt`, "Plan B: svo" with the prompt of `hg-walk-b.txt`, "Plan C: síðast" with the prompt of `hg-walk-a.txt` and `--needs` A and B, and "Plan D: án prompts" with no prompt and `--needs` C. Give the card `--next-prompt-file "$TEMP/hg-walk-b.txt"` with `item set`, so a prompt sits on the card too.

Write a one off script to `.playwright-mcp/plan-order-check.mjs` (the folder is gitignored, the file is never committed). Take the sign in, the `check` helper, the browser launch and the `addInitScript` block from the walk script in `docs/superpowers/plans/2026-12-09-saga-nyjast-efst.md`, Task 1, Step 8, unchanged, and add `permissions: ['clipboard-read', 'clipboard-write']` to `newContext`. The script opens `/p/metta`, opens the card by its title through the search (as that script opens its card), stays on the Staða tab and checks, printing one `ok` or `FAIL` line each:

1. `.hg-plan-now` reads `Má byggja núna, samhliða: Plan A og Plan B.`
2. The rows of Plan A and Plan B each hold `.hg-plan-open` with the text `Má byggja núna` and one `.hg-plan-copy` button with the text `Afrita prompt`.
3. The row of Plan C holds `Bíður: Plan A og Plan B` and no `.hg-plan-copy`. The row of Plan D holds `Bíður: Plan C` and no button.
4. A click on Plan B's `.hg-plan-copy` puts a text on the clipboard whose first line starts `Huginn verk #` and whose last line is `Lotuheiti: Prófun: röð plana, plan B`, and the button reads `Afritað`.
5. The hint in `.hg-resume` contains `Afritar prompt fyrir Plan A.`, and a click on `.hg-resume-btn` puts a text on the clipboard that contains `plan A` and not `plan B` (the card's own prompt is B's and must lose).
6. After `H plan set <A> --status building` and `H plan set <B> --status building` (run from the script with `child_process.execFileSync`, then wait for the realtime update, at most 10 s): `.hg-plan-now` is gone, both rows still hold a `.hg-plan-copy`, neither holds `.hg-plan-open`.
7. After `H plan set <A> --status done` and `H plan set <B> --status done`: `.hg-plan-now` reads `Má byggja núna: Plan C.`, the row of Plan C holds the button, the rows of A and B hold no `.hg-plan-order`.
8. After `H plan set <C> --hold "Fable lota uppfærir planið fyrst"`: the row of Plan C reads `Stöðvað: Fable lota uppfærir planið fyrst` and holds no `.hg-plan-copy`, `.hg-plan-now` is gone, and the hint in `.hg-resume` is back to `Afritar samhengisprompt fyrir nýtt spjall.` (nothing may be built, so the card's own prompt is what is left).
9. After `H plan set <C> --hold none` and `H plan set <C> --status done`: the row of Plan D (open, no prompt) reads `Prompt vantar` and holds no button, and there is no `.hg-plan-now`.
10. At 390 by 844 (a second context, opened while the board is in the state of check 7 or on a fresh scratch card in state 1): the button of the open plan is fully inside the panel's width (`getBoundingClientRect().right <= window.innerWidth`).
11. A card that does not use the order (open "Birgðir: hálf vistun vöru" through the search): no `.hg-plan-now` and no `.hg-plan-order` anywhere in the panel.

Last line `ok all` or the number of failures. Then close the scratch card: `H item close <ITEM> --project metta --dropped`. Take one screenshot of the Staða tab in state 1 at each viewport into `.playwright-mcp/shots/` and read both: the new line sits between the heading "Plön" and the first plan, and the button sits at the right edge of the plan's own box under the path. If check 11's card is closed by then, pick any open card with a plan and no prompt from `H pull --json --project metta`, or skip the check and say so.

Run: `SITE=http://localhost:4173 node .playwright-mcp/plan-order-check.mjs`
Expected: every line `ok`, then `ok all`. Paste the output into the progress doc.

- [ ] **Step 2: `cli/README.md`**

Replace the two rows of the write command table for `plan add` and `plan set` with these three:

```
| `plan add <item>` | `huginn plan add 1a2b3c4d --name "Plan A: efni" --path docs/plan.md --status todo --prompt-file plan-a.txt --needs 0c1d2e3f` (`--prompt-file` er byggingarprompt plansins, `--needs` eru plön á sama spjaldi sem verða að vera lokin áður en þetta byrjar, `--hold "ástæða"` stöðvar planið) |
| `plan set <pid>` | `huginn plan set 0c1d2e3f --status building` (tekur líka `--name`, `--path`, `--prompt-file`, `--needs pid,pid` eða `--needs none`, og `--hold "ástæða"` eða `--hold none`; minnst einn rofi; tóm promptskrá hreinsar promptið; `--needs` er hafnað ef það nefnir plan á öðru spjaldi, planið sjálft eða fer í hring; `--status building` er hafnað á plani sem bíður annars plans eða er stöðvað, nema með `--force`) |
| `plan prompt <pid>` | `huginn plan prompt 0c1d2e3f` (prentar prompt plansins og ekkert annað; villa ef planið ber ekkert) |
```

In the section `## Spegill`, in the bullet `**item.md.**`, add this sentence at its end:

```
Hvert plan sem er ekki lokið ber `- Auðkenni:`. Á spjaldi þar sem plan ber prompt eða `--needs` stendur ein lína undir `## Plön` um hvaða plön má byggja núna (samhliða ef þau eru fleiri en eitt), plan sem er ekki byrjað ber `- Röð: má byggja núna`, `- Röð: bíður <plön>` eða `- Stöðvað: <ástæða>`, plan með prompt ber `- Prompt: skráð, huginn plan prompt <auðkenni>` og plan sem má byggja en ber ekkert ber `- Prompt: vantar`. Textinn í promptinu er aldrei í speglinum. `sync` varar við plani sem má byggja en ber ekkert prompt.
```

- [ ] **Step 3: `CLAUDE.md` and the progress doc**

`CLAUDE.md`: one bullet at the end of the list under `## Current state` in the style of the bullets before it ("Prompt á hvert plan (2026-12): ... migration 0023 ... See `docs/progress/NN-prompt-a-hvert-plan.md`."), the progress doc added to the sentence that lists the open items docs, `planOrder` added to the `lib/` line and `planOrder` to the `cli/lib/` line of the folder structure, the migration bullet `0023_hg_plan_prompt_needs : applied through MCP ...` under Migrations, and the new commands in the `node cli/huginn.mjs` line under Commands.

The progress doc follows `docs/progress/39-saga-nyjast-efst.md`: what was built per task with commit ids, Rulings (every review finding that was rejected or changed the plan), the walk output from Step 1 and the CLI walk from Task 4, the test count, "For Heimir to try" (open "Kennsla: Áhættumat" after Task 9: the line above the plans, "Afrita prompt" on the open plans, "Halda áfram" and its hint), and Open items.

- [ ] **Step 4: Verify and commit**

Run: `npm run test` and `npm run build`
Expected: both green.

```bash
git add cli/README.md CLAUDE.md docs/progress/
git commit -m "docs(vinnubord): prompt and order on every plan, what was built"
```

---

### Task 8: The skill text, in metta2_new

**Files:**
- Modify: `D:/Claude Code/metta2/metta2_new/.claude/skills/huginn/SKILL.md` (outside this repo, in its main folder on `main`)

This task runs after the merge (the skill must not describe commands that are not live). A transcription: every block below is verbatim.

- [ ] **Step 1: Replace steps 2 to 5 of the section `## Þegar plan er skrifað`**

Step 1 of that section stays. Replace the lines of steps 2, 3, 4 and 5 (from the line that starts `2. \`huginn plan add` to the end of the line that starts `5. Í byggingarlotu gildir sniðið`) with:

```
2. Skráðu öll plön verksins fyrst: `huginn plan add <id> --name "Plan A: efni" --path docs/superpowers/plans/<skjal>.md --status todo --json` (slóð í repoinu). Svarið ber auðkenni plansins, sem promptið nefnir.
3. Hönnunarskjalið á verkið: `huginn file add <id> <slóð spec> --repo-path <slóð spec> --note "Hönnunarskjal fyrir <efni>, fyrir Heimi og byggjanda"`. Planið sjálft fer ekki í `file add`, Skjöl flipinn sýnir það af planskráningunni.
4. Prompt og röð á hvert plan. Skrifaðu prompt hvers plans í skrá eftir sniðinu hér fyrir neðan, svo:
   `huginn plan set <pid> --prompt-file <skrá> --needs <pid,pid>`
   `--needs` nefnir plönin á sama spjaldi sem verða að vera komin í Lokið áður en þetta plan byrjar: plön sem það byggir á, og plön sem það má ekki byggjast samhliða (þau breyta sömu skrám). Plön sem engin röð er á milli má byggja samhliða, svo hvert par sem má ekki byggja saman fær röð, og ef ekki mega fleiri en tvær lotur ganga í einu er það líka skrifað sem röð. Plan sem þarf ekkert fær engan `--needs`. Spjaldið sýnir þá sjálft hvaða plön má byggja núna og hvort þau eru fleiri en eitt, og hvert þeirra ber hnappinn Afrita prompt. Ekkert promptskjal fer í repoið og engin regla um næsta plan fer í prompt: lotan sem klárar plan skrifar ekkert prompt.
5. `huginn item set <id> --status ready --next-step "Plan A og Plan B má byggja núna, hvort í sinni lotu: claude --model opus í vinnusvæðinu D:\Claude Code\metta2 (utan repoins), repoið er metta2_new"`. `--next-prompt-file` er ekki skrifað fyrir byggingu: promptið er á planinu, og hnappurinn Halda áfram afritar prompt fremsta plansins sem má byggja.
6. Segðu Heimi í lokin hvaða plön má byggja núna, hver þeirra samhliða, og hvað hin bíða eftir, eins og `--needs` segir það, og að promptin séu á spjaldinu.
7. Í byggingarlotu gildir sniðið: `plan set <pid> --status building` í upphafi færir verkið sjálft í Í byggingu, `--status done` í lokin færir það í bið eftir þeim sem á elsta opna handtakið, eða í Lokið ef enginn á neitt opið. Ef `--status building` er hafnað af því að planið bíður annars plans eða er stöðvað er lotan að byrja of snemma eða á röngu plani: hún stöðvast og segir Heimi frá. `--force` aðeins ef hann segir til.
8. Plan sem má ekki byggja strax þótt röðin leyfi það (planið þarf að uppfæra fyrst, ákvörðun vantar) er stöðvað: `huginn plan set <pid> --hold "Fable lota uppfærir planið fyrst"` (ein lína, mest 80 stafir). Spjaldið sýnir þá Stöðvað og ástæðuna á planinu og býður ekkert prompt. `--hold none` tekur stöðvunina af.
9. Prompt plans sem þarf að laga: `huginn plan prompt <pid>` prentar það, og `huginn plan set <pid> --prompt-file <skrá>` skrifar það nýja. Röðin er löguð með `--needs`, og `--needs none` tekur hana af. Fable lota sem uppfærir plan les prompt þess líka yfir og skrifar það nýtt ef það nefnir eitthvað sem breyttist.
```

- [ ] **Step 2: Session close, item 5**

In `## Lotulok (skyldulisti)`, item 5, replace the sentence

```
Plan sem fór í done í lið 4 hreinsaði gamla næsta skrefið og promptið sjálft, svo skrifaðu nýtt aðeins ef eitthvað á við.
```

with

```
Prompt næsta plans er á planinu sjálfu (Afrita prompt á spjaldinu, `huginn plan prompt <pid>`), svo lotan skrifar ekkert prompt fyrir það. Byggingarlota breytir aldrei plani eða prompti annars plans. Ef byggingin sýndi að plan sem á eftir kemur þarf að breytast áður en það er byggt (fall fékk annað heiti, úrskurður færði verk, verk féll út) stöðvar lotan það plan með `huginn plan set <pid> --hold "Fable lota uppfærir planið fyrst"` og skrifar í næsta skref hvað þarf að laga og hvar það stendur. Fable lotan sem lagar planið tekur stöðvunina af. Plan sem fór í done í lið 4 hreinsaði næsta skref og prompt spjaldsins nema annað plan sé enn í byggingu: þá standa þau, og lotan hreinsar þau sjálf ef þau nefna planið sem lauk. Skrifaðu nýtt næsta skref aðeins ef eitthvað á við sem plönin segja ekki.
```

- [ ] **Step 3: The rules list**

At the end of the section `## Reglur` add:

```
- Hvert plan ber sitt prompt og sína röð í Huginn (`plan set --prompt-file --needs`). Promptskjal í repoinu og regla um næsta plan eru ekki skrifuð lengur.
- Plan sem má ekki byggja strax er stöðvað með `--hold` og ástæðu, aldrei skilið eftir með úrelt prompt. Byggingarlota breytir ekki plani eða prompti annars plans, hún stöðvar það.
```

- [ ] **Step 4: Check and commit, in metta2_new**

```bash
cd "D:/Claude Code/metta2/metta2_new"
perl -CSD -ne 'while(/[\x{2014}\x{2013}\x{2212}]/g){$c++} END{print $c//0}' .claude/skills/huginn/SKILL.md
npm run check:escapes
git add .claude/skills/huginn/SKILL.md
git commit -m "docs(huginn): every plan carries its prompt and its order, no prompts file"
git push origin main
```

Expected: the perl line prints `0`, `check:escapes` passes. The commit message ends with the `Co-Authored-By:` trailer.

---

### Task 9: The data move (the controller, after the merge and Task 8)

No file. Run from `D:/Claude Code/metta2/metta2_new` with `node "D:/Claude Code/Huginn/huginn/cli/huginn.mjs"` (here `huginn`), which is the merged CLI.

- [ ] **Step 1: The prompts of Kennsla: Áhættumat (45e5863b)**

Plan ids: A `7aa5b1f1`, B `877733e1`, C `ef99f797`, D `86540830`, E `50e1370c`. Write this script to `.qa-out/prompt-a-plan/extract.mjs` in metta2_new (gitignored) and run it with `node .qa-out/prompt-a-plan/extract.mjs`:

```js
// Cuts the five prompts out of the prompts file of Áhættumat round two and
// drops the closing sentence about the "Næsta plan" rule. One off.
import { readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const doc = readFileSync('docs/superpowers/plans/2026-12-09-ahaettumat-umferd-tvo-prompts.md', 'utf8').replace(/\r\n/g, '\n')
for (const letter of ['A', 'B', 'C', 'D', 'E']) {
  const head = doc.indexOf(`### Plan ${letter}\n`)
  const open = doc.indexOf('```', head)
  const start = doc.indexOf('\n', open) + 1
  const end = doc.indexOf('\n```', start)
  if (head < 0 || open < 0 || end < 0) throw new Error(`Plan ${letter} fannst ekki`)
  const text = doc.slice(start, end).replace(/ ?Við lotulok: farðu eftir kaflanum Næsta plan í \S+prompts\.md[^.]*\./, '')
  if (text.includes('Næsta plan')) throw new Error(`Plan ${letter}: setningin um Næsta plan stendur enn`)
  if (!text.startsWith(`Lotuheiti: Kennsla: Áhættumat, plan ${letter}`)) throw new Error(`Plan ${letter}: byrjar ekki á Lotuheiti`)
  const out = join(tmpdir(), `ahm-plan-${letter}.txt`)
  writeFileSync(out, `${text.trimEnd()}\n`)
  console.log(out, text.length)
}
```

Then, for every plan of the card that is not Lokið (`huginn pull --json` piped to a small `node -e` that prints the five statuses, never read into the context whole), with the path the script printed:

```bash
huginn plan set 7aa5b1f1 --prompt-file <ahm-plan-A.txt>
huginn plan set 877733e1 --prompt-file <ahm-plan-B.txt>
huginn plan set ef99f797 --prompt-file <ahm-plan-C.txt> --needs 7aa5b1f1,877733e1
huginn plan set 86540830 --prompt-file <ahm-plan-D.txt> --needs 877733e1,ef99f797
huginn plan set 50e1370c --prompt-file <ahm-plan-E.txt> --needs 877733e1,ef99f797
```

A plan that is Lokið is skipped, but it stays in the `--needs` of the others (a done plan blocks nothing). Then clear the card's own next step and prompt, which the plans now replace:

```bash
: > "$TEMP/hg-empty.txt"
huginn item set 45e5863b --next-step " " --next-prompt-file "$TEMP/hg-empty.txt"
```

If a session of plan A or B is still running it may write a prompt onto the card again by the old rule. That does no harm ("Halda áfram" copies the plan's own prompt first), and it is cleared when the last plan goes done.

- [ ] **Step 2: The note in the prompts file**

In metta2_new, under the heading of `docs/superpowers/plans/2026-12-09-ahaettumat-umferd-tvo-prompts.md`, one new paragraph:

```
Frá 9. desember 2026 ber hvert plan sitt prompt og sína röð í Huginn (spjaldið Kennsla: Áhættumat, hnappurinn Afrita prompt á hverju plani). Þetta skjal er ekki lengur uppfært og kaflinn Næsta plan gildir ekki um lotur sem byrja eftir þann dag.
```

- [ ] **Step 3: Vörumóttaka: viðbætur (2934a63f)**

Its one open plan, B2b (`c928bd1b`), has no prompt anywhere, and the card's next step says a Fable session updates the plan first. Stop it, so the card says so on the plan:

```bash
huginn plan set c928bd1b --hold "Fable lota uppfærir planið fyrst, sjá næsta skref spjaldsins"
```

The Fable session that updates the plan writes its prompt by the new rule and lifts the hold.

- [ ] **Step 4: Check and mirror**

`huginn sync`, then read `docs/huginn/kennsla-ahaettumat-fragangur-umferdar-eitt-45e586/item.md`: under `## Plön` the line and the `- Röð:` lines agree with the statuses (with A and B both Lokið the line is `Má byggja núna: Plan C.`), and every plan that is not Lokið has a `- Prompt: skráð` line. Open the card on huginn.pro is Heimir's check, listed in the progress doc. `npm run check:escapes`, commit `docs/huginn` and the prompts file, push `main`.

---

## Merge

After the Fable review of `git diff main...HEAD` is clean (and every fix round reviewed): `git fetch origin`, `git rebase origin/main`, `npm run test`, `npm run build`, `git push origin HEAD:main`. The migration is already applied and is compatible with the code on main before the merge: the old code never reads or writes the two columns, and the old CLI's `plan add` leaves them at their defaults.

Then, in the main checkout, `git pull --ff-only` and add this plan's cache entries to the main checkout's translation cache without copying the file over it:

```bash
node -e "const fs=require('fs');const [from,to]=process.argv.slice(1);const a=JSON.parse(fs.readFileSync(from,'utf8'));const b=JSON.parse(fs.readFileSync(to,'utf8'));for(const k of Object.keys(a))if(!(k in b))b[k]=a[k];fs.writeFileSync(to,JSON.stringify(Object.fromEntries(Object.keys(b).sort().map((k)=>[k,b[k]])),null,2)+String.fromCharCode(10))" .superpowers/wt/plan-prompt/src/shared/i18n/locales/.is.cache.json src/shared/i18n/locales/.is.cache.json
```

`node scripts/translate-is.mjs --dry-run` in the main checkout then prints `0 to translate`. Remove the worktree and delete the branch. Vercel deploys `main` to huginn.pro by itself. Then Task 8, then Task 9.

## Huginn writes (the controller, not an implementer)

Every command run in this repo carries `--project metta`. The card id and the plan row id are in the prompt that started the session.

- At the start: `plan set <plan id> --project metta --status building`.
- Anything only Heimir can do (the connector declines the migration): `action add <card id> --project metta --owner H ...` at once, with the SQL in `--payload-file`.
- After the merge and Tasks 8 and 9: `file add <card id> docs/progress/NN-prompt-a-hvert-plan.md --project metta --repo-path docs/progress/NN-prompt-a-hvert-plan.md --note "Prompt á hvert plan: hvað var byggt og hvað Heimir prófar, í Huginn repoinu"`, one `ruling add` for each ruling of the build, one action on Heimir (`--kind yesno`, title "Sýnir spjaldið Kennsla: Áhættumat rétt hvaða plön má byggja?", the body says where to look: the line above the plans, Afrita prompt on each open plan, Halda áfram and its hint), then `plan set <plan id> --project metta --status done`.
- Last, from `D:/Claude Code/metta2/metta2_new` (outside this repo): `huginn sync`, `npm run check:escapes`, commit `docs/huginn`, push `main`. Tell Heimir in a few lines what was written.

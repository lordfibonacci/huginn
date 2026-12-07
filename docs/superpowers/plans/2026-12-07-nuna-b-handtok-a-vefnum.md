# Núna B: the action row, the action reader, answers and snooze on the web. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** On a card's Staða tab an action is one short line; a click opens it in a reader where it is read, answered (yes or no, text, or done) and snoozed, and a card can be snoozed from the same tab.

**Architecture:** `ActionList` draws rows from pure helpers in `lib/actions.ts`; `ActionReader` takes the place of the item panel the way `FileReader` does (the panel stays mounted and hidden, the side panel takes its wide width). One small `SnoozeMenu` serves the reader and the card. Every write is one row update through a new function in `lib/api.ts`; the board follows through realtime as it does today.

**Tech Stack:** React 19, TypeScript, react-i18next, plain CSS with tokens in `vinnubord.css`, vitest for the pure helpers.

**Spec:** `docs/superpowers/specs/2026-12-07-nuna-og-handtok-design.md`, section 8 (the row, the reader, card snooze). The prototype Heimir approved: `D:/Claude Code/metta2/metta2_new/.superpowers/brainstorm/5504-1796644821/content/handtok-lesari.html` (outside this repo; open it in a browser to see the intended look, its markup is not the source). Huginn card `03a9bf9a`. Plan B of five. **Needs plans A1 and A2 on main.**

## Global Constraints

- No migration, no CLI change.
- All values live as tokens in `:root` at the top of `vinnubord.css`; rules only reference tokens. New tokens and rules are given verbatim below.
- No coloured left rails and no tinted bordered boxes. The advice is a small heading and plain text.
- Touch targets are at least `--hg-touch` (44 px). Fields use `--hg-fs-field` so iOS does not zoom.
- Strings go in `src/shared/i18n/locales/en.json` and `is.json` by hand, with the Icelandic given here. Do not run `npm run translate`. For every new key also add `{ "hash": <hash of the English value>, "value": <the Icelandic value> }` to `src/shared/i18n/locales/.is.cache.json` under the dotted key, with `hash` copied from `scripts/translate-is.mjs` line 79, so a later translate run leaves them alone. Check: `node scripts/translate-is.mjs --dry-run` lists none of the new keys.
- No em dashes and no hyphen dashes as punctuation. Commit prefix and scope as in `CLAUDE.md`, with a `Co-Authored-By:` trailer. Worktree: `git worktree add .superpowers/wt/nuna-b -b nuna-b`.
- Verification in a browser runs on the worktree's own preview (`npm run build && npm run preview`, port 4173) signed in as the smoke user from `.env` (the Claude service user), on one scratch card created for the task and dropped at its end. Never answer, snooze or reopen a real action of Heimir or Árni while testing.
- Implementer budget per dispatch: at about 60 tool calls or 150k context, commit what is green and report DONE_WITH_CONCERNS with what is left.

## Size and profile

| Task | Files | Size |
| --- | --- | --- |
| 1. Pure helpers and the API writes | `lib/actions.ts`, `lib/actions.test.ts`, `lib/snooze.ts`, `lib/snooze.test.ts`, `lib/api.ts`, `lib/history.ts`, `lib/history.test.ts` | S |
| 2. Strings and styles | `en.json`, `is.json`, `.is.cache.json`, `vinnubord.css` | S |
| 3. The row and the snooze menu | `components/panel/ActionList.tsx`, `components/panel/SnoozeMenu.tsx` (new), `components/panel/StatusTab.tsx`, `components/panel/ItemSnooze.tsx` (new) | M |
| 4. The reader | `components/panel/ActionReader.tsx` (new), `components/ItemPanel.tsx`, `pages/BoardPage.tsx` | M |
| 5. "Komið aftur" on the card | `lib/cards.ts`, `lib/cards.test.ts`, `components/Board.tsx`, `components/ItemCard.tsx` | S |
| 6. Screenshots and docs | `scripts/hg-shots.mjs`, `CLAUDE.md`, `docs/progress/24-nuna-b.md` (new) | S |

No L. Not a small task (the item panel is shared by every card). Full profile. Tasks 1, 2 and 5 on Sonnet, Tasks 3 and 4 on Opus, Task 6 on Sonnet. Reviews of 3 and 4 on Opus.

## Review Focus

1. Answering twice fast (double click on Já) must write once. The buttons are disabled while the write runs (`useAsyncAction().busy`).
2. A `text` answer of only spaces must not send. Test: the Senda svar button is disabled until the trimmed text is not empty.
3. An action that is closed or deleted by someone else while its reader is open must not crash: the reader shows the closed state, or closes when the row is gone. Test in Task 4 Step 4.
4. "Velja dag" must not accept today or an earlier day (`min` on the date field is tomorrow, and `snoozeAction` is not called for a day that is not later than today). Test: `snooze.test.ts` "snoozeChoices".
5. A long title or a long word must wrap inside the row and the reader, never widen the panel. Test: the scratch card of Task 3 carries a 120 character title without spaces.

---

### Task 1: Pure helpers and the API writes

**Interfaces:**
- Produces, `lib/snooze.ts`:

```ts
export function addDays(day: string, n: number): string            // UTC day arithmetic
export type SnoozeChoice = { key: 'tomorrow' | 'week' | 'month'; until: string }
export function snoozeChoices(today: string): SnoozeChoice[]       // +1 day, +7 days, same day next month (clamped to the month's last day)
```

- Produces, `lib/actions.ts`:

```ts
export type ActionGroups = { active: Action[]; snoozed: Action[]; closed: Action[] }
export function groupActions(actions: Action[], today: string): ActionGroups   // each oldest first by created_at, then id
export type AnswerView = { tone: 'yes' | 'no' | 'done' | 'text' | 'cancelled'; note: string }
export function answerView(action: Action): AnswerView | null                   // null while the action is open
export function paragraphs(text: string): string[]                              // split on blank lines, trimmed, empty ones dropped
```

- Produces, `lib/api.ts`:

```ts
export async function answerAction(id: string, answer: { answer?: 'yes' | 'no'; text?: string }): Promise<void>
export async function snoozeAction(id: string, until: string, reason: string | null): Promise<void>
export async function wakeAction(id: string): Promise<void>
export async function snoozeItem(id: string, until: string, reason: string | null): Promise<void>
export async function wakeItem(id: string): Promise<void>
```

- [ ] **Step 1: Tests.** `snooze.test.ts`:

```ts
it('snoozeChoices', () => {
  expect(snoozeChoices('2026-12-07')).toEqual([
    { key: 'tomorrow', until: '2026-12-08' },
    { key: 'week', until: '2026-12-14' },
    { key: 'month', until: '2027-01-07' },
  ])
  expect(snoozeChoices('2027-01-31')[2].until).toBe('2027-02-28')
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
})
```

  `actions.test.ts`: `groupActions` puts an open action snoozed to a later day in `snoozed`, one snoozed to today in `active`, a done or cancelled one in `closed`, each group oldest first; `answerView` gives `{ tone: 'yes', note: 'með fyrirvara' }` for a closed yesno with `answer_text`, `{ tone: 'no', note: '' }`, `{ tone: 'text', note: 'Advania' }`, `{ tone: 'done', note: '' }` for a closed check, `{ tone: 'cancelled', note: 'planið breyttist' }` (the note is `cancel_reason`), and `null` for an open one; `paragraphs('a\r\n\r\n b \n\n\n')` is `['a', 'b']`.
  `history.test.ts`: `describeEvent` gives key `actionAnswered` with params `{ answer: 'Já' }` for `action.done` with `data.answer === 'yes'`, `{ answer: 'Nei' }` for `'no'`, key `actionAnsweredText` for `action.done` with only `data.answer_text`, `actionDone` when `data` is empty; `actionSnoozed` with `{ day: '14. des.' }` for `action.snoozed` with `data.until = '2026-12-14'`, `itemSnoozed` likewise, `actionWoken` and `itemWoken` without params.

- [ ] **Step 2: Run, fail, implement, run.** In `history.ts` add the four snooze and wake kinds and the `action.done` cases to `describeEvent` (before `default`), using `snoozeDay` from `lib/snooze.ts`. In `api.ts`:
  - `answerAction`: `update({ done_at: new Date().toISOString(), done_by: userId, answer: answer.answer ?? null, answer_text: answer.text?.trim() || null })`, `.eq('id', id).is('done_at', null)`, error `'Gat ekki vistað svarið.'`.
  - `snoozeAction`: `update({ snoozed_until: until, snooze_reason: reason })`, `.eq('id', id).is('done_at', null)`, error `'Gat ekki frestað handtakinu.'`.
  - `wakeAction`: `update({ snoozed_until: null, snooze_reason: null })`, error `'Gat ekki tekið handtakið upp.'`.
  - `snoozeItem` and `wakeItem`: the same two columns on `hg_items` by id, without `updated_by` (a snooze is silent), errors `'Gat ekki frestað spjaldinu.'` and `'Gat ekki tekið spjaldið upp.'`.
  `markActionDone` stays as it is: the row's check box and "Breyta svari" use it.

- [ ] **Step 3: Commit.** `git commit -m "feat(vinnubord): helpers and writes for answering and snoozing"`

Verification set: `npx vitest run src/vinnubord/lib`, `npx tsc -b`.

---

### Task 2: Strings and styles

- [ ] **Step 1: Strings.** Under `vinnubord.panel` add the object `act` (English, Icelandic):

| Key | en | is |
| --- | --- | --- |
| `kind.check` | Do | Gera |
| `kind.yesno` | Yes or no | Já eða nei |
| `kind.text` | Answer | Svar |
| `kind.item` | Card | Spjald |
| `snoozedCount` | Snoozed ({{count}}) | Frestað ({{count}}) |
| `backOn` | Back {{day}} | Kemur aftur {{day}} |
| `isBack` | Back again | Komið aftur |
| `open` | Open {{title}} | Opna {{title}} |
| `back` | Back | Til baka |
| `position` | Action {{index}} of {{total}} | Handtak {{index}} af {{total}} |
| `closedState` | Dealt with | Afgreitt |
| `snoozedState` | Snoozed until {{day}} | Frestað til {{day}} |
| `wrote` | {{name}} wrote {{when}} | {{name}} skrifaði {{when}} |
| `advice` | Claude's advice | Ráðlegging Claude |
| `answerHead` | Answer | Svara |
| `doneHead` | When this is done | Þegar þetta er búið |
| `yes` | Yes | Já |
| `no` | No | Nei |
| `done` | Done | Gert |
| `send` | Send answer | Senda svar |
| `addNote` | Add a note to the answer | Bæta athugasemd við svarið |
| `notePlaceholder` | Note with the answer (optional) | Athugasemd með svarinu (valfrjálst) |
| `textPlaceholder` | Write the answer here | Skrifaðu svarið hér |
| `theAnswer` | The answer | Svarið |
| `answerText` | Answer: {{text}} | Svar: {{text}} |
| `by` | {{name}}, {{when}} | {{name}}, {{when}} |
| `change` | Change the answer | Breyta svari |
| `next` | Next action | Næsta handtak |
| `toList` | Back to the list | Til baka í listann |
| `handled` | Claude has dealt with this | Claude hefur unnið úr þessu |
| `snooze` | Snooze | Fresta |
| `snoozeReason` | Reason, for example Waiting for RV (optional) | Ástæða, til dæmis Bíður RV (valfrjálst) |
| `tomorrow` | Tomorrow | Á morgun |
| `week` | In a week | Eftir viku |
| `month` | In a month | Eftir mánuð |
| `pickDay` | Pick a day | Velja dag |
| `snoozedHead` | Snoozed | Frestað |
| `wake` | Take up now | Taka upp núna |
| `wakeItem` | Take the card up now | Taka spjaldið upp núna |
| `itemSnooze` | Snooze the card | Fresta spjaldi |
| `park` | On hold, no day | Í bið, enginn dagur |
| `itemSnoozedBy` | Every action on the card is snoozed. | Öll handtök spjaldsins eru frestuð. |
| `openItem` | Open the card | Opna spjaldið |

  Under `vinnubord.history` add: `actionAnswered` (answered an action: {{answer}} / svaraði handtaki: {{answer}}), `actionAnsweredText` (answered an action / svaraði handtaki), `actionSnoozed` (snoozed an action until {{day}} / frestaði handtaki til {{day}}), `actionWoken` (took an action up again / tók handtak upp aftur), `itemSnoozed` (snoozed the card until {{day}} / frestaði spjaldinu til {{day}}), `itemWoken` (took the card up again / tók spjaldið upp aftur). Under `vinnubord.history.actionFields` (the map that names changed action fields) add `title` (title / fyrirsögn), `advice` (advice / ráðlegging), `kind` (kind / gerð). Under `vinnubord.card` add `back` (Back again / Komið aftur).

- [ ] **Step 2: Tokens.** In `:root` of `vinnubord.css`, after the block "Status tab, files, questions, history", add:

```css
  /* ---------- Action row, action reader, snooze menu ---------- */
  --hg-act-row-pad: 10px 14px;
  --hg-act-row-min: 60px;
  --hg-act-title-weight: 700;
  --hg-act-meta-size: 12px;
  --hg-act-meta-gap: 2px;
  --hg-kind-pad: 3px 8px;
  --hg-kind-size: 11px;
  --hg-ar-pad: 26px 34px 28px;
  --hg-ar-pad-phone: 20px 18px 22px;
  --hg-ar-title-size: 24px;
  --hg-ar-title-line: 1.25;
  --hg-ar-meta-margin: 8px 0 22px;
  --hg-ar-text-size: 15.5px;
  --hg-ar-text-line: 1.62;
  --hg-ar-text-gap: 14px;
  --hg-ar-measure: 62ch;
  --hg-ar-label-margin: 26px 0 6px;
  --hg-ar-label-size: 12px;
  --hg-ar-label-track: 0.06em;
  --hg-ar-answer-pad: 16px 22px 18px;
  --hg-ar-answer-gap: 10px;
  --hg-ar-big-h: 48px;
  --hg-ar-big-w: 110px;
  --hg-ar-big-pad: 0 22px;
  --hg-ar-big-size: 15.5px;
  --hg-ar-note-h: 76px;
  --hg-snooze-w: 250px;
  --hg-snooze-pad: 6px;
  --hg-snooze-gap: 8px;
  --hg-snooze-item-h: 40px;
  --hg-snooze-item-pad: 0 12px;
  --hg-snooze-shadow: 0 30px 60px -20px rgba(0, 0, 0, 0.9);
  --hg-snooze-z: 5;
  --hg-radius-snooze: 14px;
  --hg-radius-snooze-item: 9px;
```

- [ ] **Step 3: Rules.** Replace the existing rules `.hg-act`, `.hg-act .hg-av`, `.hg-act-body`, `.hg-act.hg-act-done .hg-act-body`, `.hg-act.hg-act-cancelled .hg-act-body` and `.hg-act.hg-act-cancelled .hg-check` with this block (keep `.hg-act-when`, `.hg-act-edited` and `.hg-act-cancel-mark` as they are):

```css
.hg-act { border-radius: var(--hg-radius-code); background: var(--hg-chip-bg); }
.hg-act-row { display: flex; align-items: center; gap: var(--hg-pn-list-gap); min-height: var(--hg-act-row-min); padding: var(--hg-act-row-pad); }
.hg-act-row > input { width: var(--hg-check-size); height: var(--hg-check-size); margin: 0; flex: none; accent-color: var(--hg-teal); cursor: pointer; }
.hg-act-open {
  flex: 1; min-width: 0; display: flex; align-items: center; gap: var(--hg-pn-list-gap); min-height: var(--hg-touch); padding: 0; border: none;
  background: none; color: inherit; font: inherit; text-align: left; cursor: pointer;
}
.hg-act-open:focus-visible { outline: none; box-shadow: 0 0 0 var(--hg-sel-ring) var(--hg-sel-color); border-radius: var(--hg-radius-chip); }
.hg-act-main { flex: 1; min-width: 0; }
.hg-act-title { font-weight: var(--hg-act-title-weight); line-height: 1.3; overflow-wrap: anywhere; }
.hg-act-meta { margin-top: var(--hg-act-meta-gap); font-size: var(--hg-act-meta-size); color: var(--hg-ink-3); overflow-wrap: anywhere; }
.hg-act.hg-act-quiet { background: none; box-shadow: inset 0 0 0 1px var(--hg-line); }
.hg-act.hg-act-quiet .hg-act-title { font-weight: 600; color: var(--hg-ink-2); }
.hg-act.hg-act-cancelled .hg-act-title { color: var(--hg-ink-3); text-decoration: line-through; }
.hg-kind { flex: none; padding: var(--hg-kind-pad); border-radius: var(--hg-radius-chip); background: var(--hg-surface-2); font-size: var(--hg-kind-size); font-weight: 800; white-space: nowrap; color: var(--hg-ink-2); }
.hg-kind-yesno { color: var(--hg-gold); }
.hg-kind-text { color: var(--hg-lilac); }
.hg-kind-check { color: var(--hg-teal); }
.hg-ans-yes, .hg-ans-done, .hg-ans-text { color: var(--hg-teal); font-weight: 700; }
.hg-ans-no { color: var(--hg-coral); font-weight: 700; }
.hg-back-day { color: var(--hg-gold); }

.hg-ar-where { flex: 1; min-width: 0; color: var(--hg-ink-3); font-size: var(--hg-pn-small-size); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.hg-ar-body { flex: 1; min-height: 0; overflow: auto; overscroll-behavior: contain; padding: var(--hg-ar-pad); }
.hg-ar-title { margin: 0; font-size: var(--hg-ar-title-size); line-height: var(--hg-ar-title-line); font-weight: 800; overflow-wrap: anywhere; }
.hg-ar-meta { margin: var(--hg-ar-meta-margin); display: flex; flex-wrap: wrap; align-items: center; gap: var(--hg-pn-meta-gap); font-size: var(--hg-pn-small-size); color: var(--hg-ink-3); }
.hg-ar-meta button { padding: 0; border: none; background: none; color: var(--hg-link); font: inherit; cursor: pointer; }
.hg-ar-text p { margin: 0 0 var(--hg-ar-text-gap); max-width: var(--hg-ar-measure); color: var(--hg-ink-2); font-size: var(--hg-ar-text-size); line-height: var(--hg-ar-text-line); overflow-wrap: anywhere; }
.hg-ar-text a { color: var(--hg-link); }
.hg-ar-label { margin: var(--hg-ar-label-margin); font-size: var(--hg-ar-label-size); font-weight: 800; letter-spacing: var(--hg-ar-label-track); text-transform: uppercase; color: var(--hg-ink-3); }
.hg-ar-advice p { color: var(--hg-ink); }
.hg-ar-answer { flex: none; padding: var(--hg-ar-answer-pad); padding-bottom: calc(18px + var(--hg-safe-bottom)); border-top: 1px solid var(--hg-line); background: var(--hg-surface-2); }
.hg-ar-answer .hg-ar-label { margin-top: 0; }
.hg-ar-answer textarea {
  width: 100%; min-height: var(--hg-ar-note-h); margin: 0 0 var(--hg-ar-answer-gap); padding: var(--hg-field-pad); border-radius: var(--hg-radius-field);
  border: 1px solid var(--hg-line); background: var(--hg-surface); color: var(--hg-ink); font: inherit; font-size: var(--hg-fs-field); line-height: 1.45; resize: vertical;
}
.hg-ar-answer textarea:focus { outline: none; border-color: var(--hg-teal); }
.hg-ar-btns { display: flex; flex-wrap: wrap; align-items: center; gap: var(--hg-ar-answer-gap); }
.hg-ar-spacer { flex: 1; }
.hg-btn-big { min-height: var(--hg-ar-big-h); min-width: var(--hg-ar-big-w); padding: var(--hg-ar-big-pad); font-size: var(--hg-ar-big-size); font-weight: 800; }
.hg-ar-note-toggle { margin: 0 0 var(--hg-ar-answer-gap); padding: 0; border: none; background: none; color: var(--hg-ink-3); font: inherit; font-size: var(--hg-pn-small-size); text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
.hg-ar-result { font-size: var(--hg-ar-big-size); font-weight: 700; }
.hg-ar-when { color: var(--hg-ink-3); font-size: var(--hg-pn-small-size); }

.hg-snooze { position: relative; }
.hg-snooze > summary { list-style: none; }
.hg-snooze > summary::-webkit-details-marker { display: none; }
.hg-snooze-menu {
  position: absolute; right: 0; top: calc(100% + var(--hg-snooze-gap)); z-index: var(--hg-snooze-z); width: var(--hg-snooze-w); padding: var(--hg-snooze-pad);
  border-radius: var(--hg-radius-snooze); border: 1px solid var(--hg-line); background: var(--hg-surface); box-shadow: var(--hg-snooze-shadow);
}
.hg-snooze-up .hg-snooze-menu { top: auto; bottom: calc(100% + var(--hg-snooze-gap)); }
.hg-snooze-menu input[type="text"], .hg-snooze-menu input[type="date"] {
  width: 100%; min-height: var(--hg-snooze-item-h); padding: var(--hg-snooze-item-pad); border-radius: var(--hg-radius-snooze-item); border: 1px solid var(--hg-line);
  background: var(--hg-surface-2); color: var(--hg-ink); font: inherit; font-size: var(--hg-fs-field); color-scheme: dark;
}
.hg-snooze-menu button {
  width: 100%; min-height: var(--hg-snooze-item-h); display: flex; justify-content: space-between; align-items: center; gap: 16px; padding: var(--hg-snooze-item-pad);
  border: none; border-radius: var(--hg-radius-snooze-item); background: none; color: inherit; font: inherit; text-align: left; cursor: pointer;
}
.hg-snooze-menu button:hover, .hg-snooze-menu button:focus-visible { background: var(--hg-chip-bg); outline: none; }
.hg-snooze-menu button span, .hg-snooze-menu label span { color: var(--hg-ink-3); font-size: var(--hg-pn-small-size); }
.hg-snooze-menu label { display: block; padding: var(--hg-snooze-pad) 0 0; }
.hg-card-back { margin-left: var(--hg-card-st-gap); color: var(--hg-gold); }
@media (max-width: 767px) {
  .hg-ar-body { padding: var(--hg-ar-pad-phone); }
}
```

- [ ] **Step 4: Run and commit.** `npm run build`, then `git commit -m "feat(vinnubord): strings and styles for the action row, the reader and snooze"`

Verification set: `npm run build`, `node scripts/translate-is.mjs --dry-run`.

---

### Task 3: The row, the snooze menu and card snooze

**Interfaces:**
- Consumes: `groupActions`, `answerView`, `actionParts` (`lib/actions.ts`), `isBack`, `snoozeDay`, `snoozeChoices`, `dayOf` (`lib/snooze.ts`), the API writes of Task 1, `BoardToday` (`lib/mine.ts`).
- Produces:

```tsx
// components/panel/SnoozeMenu.tsx
type SnoozeMenuProps = {
  today: string
  label: string                       // the summary button text
  up?: boolean                        // opens upward (in the reader's answer bar)
  busy: boolean
  onPick: (until: string, reason: string | null) => void
  onPark?: () => void                 // adds "Í bið, enginn dagur" as the last choice
}
export function SnoozeMenu(props: SnoozeMenuProps): JSX.Element

// components/panel/ActionList.tsx
type Props = { actions: Action[]; participants: Participant[]; today: string; fresh: ...; onRead: (actionId: string) => void }

// components/panel/ItemSnooze.tsx
export function ItemSnooze({ item, day }: { item: Item; day: BoardToday }): JSX.Element | null
```

- [ ] **Step 1: `SnoozeMenu`.** A `<details className={'hg-snooze' + (up ? ' hg-snooze-up' : '')}>` whose `<summary className="hg-btn hg-btn-ghost">` shows `label`. Inside, `<div className="hg-snooze-menu">` with, in this order: a text input (`maxLength={80}`, placeholder `act.snoozeReason`), one button per `snoozeChoices(today)` entry (the label `act.tomorrow|week|month` and, in a `<span>`, `snoozeDay(until)`), a `<label>` holding `<span>{t('act.pickDay')}</span>` and `<input type="date" min={addDays(today, 1)}>` that calls `onPick` on change when the value is later than `today`, and, when `onPark` is given, a last button `act.park`. A pick passes the trimmed reason or `null`, then removes the `open` attribute of the `<details>` and clears the reason. Every button is `disabled={busy}`.

- [ ] **Step 2: `ActionList`.** `const groups = groupActions(actions, today)`. One row component for all three groups:

```tsx
<li className={`hg-act${quiet ? ' hg-act-quiet' : ''}${cancelled ? ' hg-act-cancelled' : ''}${isNew ? ' hg-fresh' : ''}`}>
  <div className="hg-act-row">
    {action.kind === 'check' && !cancelled && (
      <input type="checkbox" checked={done} disabled={busy} onChange={() => void toggle()}
             aria-label={t('vinnubord.panel.actionDone', { body: parts.title })} />
    )}
    <button type="button" className="hg-act-open" onClick={() => onRead(action.id)}
            aria-label={t('vinnubord.panel.act.open', { title: parts.title })}>
      <span className="hg-av" title={owner?.display_name}>{owner?.short ?? '?'}</span>
      <span className="hg-act-main">
        <div className="hg-act-title">{parts.title}</div>
        <div className="hg-act-meta">{meta}</div>
      </span>
      {!quiet && <span className={`hg-kind hg-kind-${action.kind}`}>{t(`vinnubord.panel.act.kind.${action.kind}`)}</span>}
    </button>
  </div>
  {error && <p className="hg-pn-error" role="alert">{error}</p>}
</li>
```

  `parts = actionParts(action)`. `quiet` is true in the snoozed and closed groups. `meta`:
  - active: the fresh mark as today when `isNew`, then `formatStampShort(created_at)`, then `· Komið aftur` (class `hg-back-day`) when `isBack(action.snoozed_until, today)`.
  - snoozed: `<span className="hg-back-day">{t('act.backOn', { day: snoozeDay(until) })}</span>` and `· <reason>` when there is one.
  - closed: the answer from `answerView`: `Já`, `Nei`, `Gert` or `act.answerText` in a span with class `hg-ans-<tone>` (cancelled: `vinnubord.panel.actionCancelled`), then `, <note>` when there is one, then `· <owner short>, <formatStampShort(done_at)>`.
  The check box toggle keeps using `useOptimisticToggle` with `markActionDone`. Layout of the three groups: `<ul className="hg-pn-list">` of active rows; `<details className="hg-details">` with summary `act.snoozedCount` when `groups.snoozed.length > 0`; then the existing closed `<details>`. The payload block, the edited line and the cancel reason leave the list (they are in the reader).

- [ ] **Step 3: `ItemSnooze` and `StatusTab`.** `StatusTab` gains props `day: BoardToday` and `onReadAction: (id: string) => void`, passes `today={day.today}` and `onRead={onReadAction}` to `ActionList`, and renders `<ItemSnooze item={item} day={day} />` directly above `<StatusControl>`. `ItemSnooze`: returns `null` for a closed or parked item. A `<section className="hg-pn-sec">`:
  - the item's own snooze is active (`isSnoozed(item.snoozed_until, day.today)`): `<p className="hg-pn-meta">` with `act.snoozedState` and `, <reason>`, then a button `act.wake` that calls `wakeItem`.
  - else `day.snoozed.has(item.id)` (every action snoozed): `<p className="hg-pn-meta">` with `act.snoozedState` (the day from the map) and the sentence `act.itemSnoozedBy`. No button.
  - else: `<SnoozeMenu today={day.today} label={t('act.itemSnooze')} busy={busy} onPick={(until, reason) => run(() => snoozeItem(item.id, until, reason))} onPark={() => run(() => updateItem(item.id, { status: 'parked', waiting_on: null }))} />`.
  Errors show in `<p className="hg-pn-error" role="alert">` under it, through `useAsyncAction`.

- [ ] **Step 4: Compile.** `ItemPanel` must pass the two new props to `StatusTab`: `day` (the prop it got in plan A1) and, until Task 4, `onReadAction={() => {}}`. Run `npm run build`.

- [ ] **Step 5: Look at it.** Create the scratch card with the CLI (`--project metta`): `item create --title "Prófanir: handtök á vefnum" --status waiting --waiting-on C --json`, and on it four actions for the service user (`--owner C`): one `check` with the old three paragraph body and no title, one `yesno` with a title, body and advice, one `text` whose title is 120 characters without a space, and one `check` snoozed a week ahead with the reason `Bíður prófs`. On the preview at 1440 by 900 and at 390 by 844: the Staða tab shows three rows and "Frestað (1)"; the long title wraps inside the row; the check box of the first row closes it and it moves under "Afgreitt (1)" with `Gert`; unchecking brings it back. "Fresta spjaldi", "Eftir viku": the card fades on the board and reads `Frestað til <dagur>`; "Taka upp núna" brings it back. Take one screenshot of the tab at each width into `.playwright-mcp/shots/` and name them in the report. Leave the card for Task 4.

- [ ] **Step 6: Commit.** `git commit -m "feat(vinnubord): short action rows, the snooze menu and card snooze"`

Verification set: `npm run build`, the scratch card on `/p/metta` at the two widths. Nothing else.

---

### Task 4: The reader

**Interfaces:**
- Produces:

```tsx
// components/panel/ActionReader.tsx
type Props = {
  action: Action
  item: Item
  participants: Participant[]
  today: string
  sequence: string[]                 // ids of the actions "Næsta handtak" walks, in order
  onGo: (actionId: string) => void
  onBack: () => void
  onOpenItem: (() => void) | null    // null on the card itself; plan C passes a function
  backLabel?: string                 // defaults to act.back; plan C passes act.toList
}
export function ActionReader(props: Props): JSX.Element
```

- [ ] **Step 1: `ActionReader`.** Markup, with the classes of Task 2:

```tsx
<div className="hg-reader">
  <div className="hg-reader-bar">
    <button type="button" className="hg-btn hg-btn-ghost" onClick={onBack}>{backLabel ?? t('act.back')}</button>
    <span className="hg-ar-where">{where}</span>
  </div>
  <div className="hg-ar-body hg-pn-body">
    <h3 className="hg-ar-title">{parts.title}</h3>
    <div className="hg-ar-meta">
      <span className={`hg-kind hg-kind-${action.kind}`}>{t(`act.kind.${action.kind}`)}</span>
      {onOpenItem ? <button type="button" onClick={onOpenItem}>{item.title}</button> : <span>{item.title}</span>}
      <span>{t('act.wrote', { name: author, when: formatStampShort(action.created_at) })}</span>
      {action.updated_at && <span>{t('vinnubord.panel.actionEdited', { when: formatStamp(action.updated_at), name: editorShort })}</span>}
    </div>
    <div className="hg-ar-text">{paragraphs(parts.body).map(...)}</div>
    {parts.advice && (<><div className="hg-ar-label">{t('act.advice')}</div><div className="hg-ar-text hg-ar-advice">{paragraphs(parts.advice).map(...)}</div></>)}
    {action.payload && (<div className="hg-code"><pre>{action.payload}</pre><CopyButton .../></div>)}
  </div>
  <div className="hg-ar-answer">{answerArea}</div>
</div>
```

  - `parts = actionParts(action)`. When `parts.body` equals `parts.title` (an old one line action) the text block is left out.
  - Each paragraph is a `<p>` whose content comes from `linkParts` of `lib/chat.ts` (links open in a new tab with `rel="noreferrer"`), line breaks inside a paragraph kept with `white-space: pre-line` set inline on the `<p>`.
  - `author` is the display name of `action.created_by`, `'Claude'` when it is the service user, `'?'` when unknown.
  - `where`: closed: `act.closedState`; snoozed: `act.snoozedState`; else when the action is in `sequence`: `act.position` with its 1 based index and `sequence.length`; else empty.
  - `answerArea`, open and not snoozed: the label (`act.doneHead` for `check`, `act.answerHead` otherwise), then for `yesno` the note toggle (`act.addNote`, which swaps to a `<textarea>` with `act.notePlaceholder`) and in `.hg-ar-btns` the buttons Já and Nei (`hg-btn hg-btn-big`), for `text` a `<textarea>` (`act.textPlaceholder`) and `act.send` (`hg-btn hg-btn-primary hg-btn-big`, disabled while the trimmed text is empty), for `check` the button `act.done` (`hg-btn hg-btn-primary hg-btn-big`); then `<span className="hg-ar-spacer" />` and `<SnoozeMenu up today={today} label={t('act.snooze')} ... onPick={(until, reason) => run(() => snoozeAction(action.id, until, reason)).then((ok) => ok && onBack())} />`. Já, Nei, Senda svar and Gert call `answerAction` (`{ answer: 'yes', text: note }`, `{ answer: 'no', text: note }`, `{ text }`, `{}`), all disabled while `busy`.
  - open and snoozed: label `act.snoozedHead`, the line `act.backOn` and the reason, and a button `act.wake` (`wakeAction`). When the action itself is not snoozed but the item's own snooze is active: the same with the item's day and the button `act.wakeItem` (`wakeItem`).
  - closed: label `act.theAnswer`, `<span className={'hg-ar-result hg-ans-' + view.tone}>` with the answer as in the row, the note after a comma, `<span className="hg-ar-when">{t('act.by', ...)}</span>`, the cancel reason line for a cancelled one, `act.handled` as a `hg-ar-when` line when `handled_at` is set and `done_by` is not the service user, then the spacer, a ghost button `act.change` (`markActionDone(action.id, false)`, not shown for a cancelled action) and, when `sequence` holds an id other than this one, the primary button `act.next` (`onGo` of the first such id), else a primary button with `backLabel` that calls `onBack`.
  - The error of `useAsyncAction` shows as `<p className="hg-pn-error" role="alert">` at the top of the answer area.

- [ ] **Step 2: Wire it.** `pages/BoardPage.tsx`: `const [readerActionId, setReaderActionId] = useState<string | null>(null)`, reset in the same effect that resets `readerFileId`. `const readerAction = selectedItem && readerActionId ? (data.actions.find((a) => a.id === readerActionId && a.item_id === selectedItem.id) ?? null) : null`. `PanelShell`: `wide={readerOpen || readerAction !== null}`, `onEscape` closes the action reader first, then the file reader, then the panel. `listShown` is also false while the action reader is open. `ItemPanel` gains `readerAction: Action | null` and `onActionReader: (id: string | null) => void`; its root `div.hg-pn` is `hidden` when either reader is open; `StatusTab` gets `onReadAction={(id) => { setTab('status'); onActionReader(id) }}`; after the file reader block it renders

```tsx
{readerAction && (
  <ActionReader
    key={readerAction.id}
    action={readerAction}
    item={item}
    participants={data.participants}
    today={day.today}
    sequence={groupActions(data.actions.filter((a) => a.item_id === item.id), day.today).active.map((a) => a.id)}
    onGo={onActionReader}
    onBack={() => onActionReader(null)}
    onOpenItem={null}
  />
)}
```

- [ ] **Step 3: Run.** `npm run test`, `npm run build`.

- [ ] **Step 4: Walk the scratch card of Task 3** on the preview at 1440 by 900 and 390 by 844:
  - open the yesno action: title, kind, card name, text, "Ráðlegging Claude", Já and Nei; "Handtak 1 af 3" in the bar;
  - add a note, press Nei: the answer area shows `Nei, <note>` in coral, the row is under Afgreitt with the same text, "Næsta handtak" opens the next one;
  - "Breyta svari": the action is open again with empty answer fields;
  - the text action: Senda svar is disabled until text is typed; send; `Svar: <text>`;
  - Fresta, Velja dag with a day ten days ahead and a reason: the reader closes and the row is under "Frestað (n)" with the day and the reason; open it, "Taka upp núna";
  - Esc closes the reader, a second Esc closes the panel;
  - with the reader open on an action, close that action from the CLI (`action cancel <aid> --reason "prufa"`): the reader shows the cancelled state without a reload and without an error in the console;
  Take screenshots of the reader open on the yesno action (before and after the answer) at both widths. Leave the card for Task 5.

- [ ] **Step 5: Commit.** `git commit -m "feat(vinnubord): the action reader, with answers, snooze and next"`

Verification set: `npm run test`, `npm run build`, the walk of Step 4 on `/p/metta` at the two widths. Nothing else.

---

### Task 5: "Komið aftur" on the card

**Files:** `lib/cards.ts`, `lib/cards.test.ts`, `components/Board.tsx`, `components/ItemCard.tsx`

- [ ] **Step 1: The model.** `lib/cards.ts`: `CardModel` gains `back: boolean`, set to `isOpen(item) && isBack(item.snoozed_until, ctx.day.today)`. `cards.test.ts`: "a card whose snooze day is today is back, one whose day was four days ago is not, a closed card never is".

- [ ] **Step 2: The card.** `Board.tsx` passes `back={c.back}` to `ItemCard`; `ItemCard` gains the prop `back: boolean` and renders `{back && <span className="hg-card-back">{t('vinnubord.card.back')}</span>}` inside `.hg-card-st`, directly after `{label}`.

- [ ] **Step 3: See it.** `npm run test`, `npm run build`. On the preview, through the Supabase MCP `execute_sql`, run `update hg_items set snoozed_until = current_date where id = '<the scratch card id>'`: the card shows "Komið aftur" in gold beside its status and is not faded. Set it back to null. Then drop the scratch card: `item set <id> --status dropped --force`.

- [ ] **Step 4: Commit.** `git commit -m "feat(vinnubord): a card whose snooze day has come says so"`

Verification set: `npm run test`, `npm run build`, the one card of Step 3. Nothing else.

---

### Task 6: Screenshots and docs

- [ ] **Step 1: `scripts/hg-shots.mjs`.** Add two shots to the phone and tabletLand runs, after the reader shots: `12-action-row` (the Staða tab of the first list row whose card has an open action) and `13-action-reader` (the first action of that card opened). The script only reads: it never presses an answer or a snooze button.

- [ ] **Step 2: `CLAUDE.md`.** A "Current state" bullet for Núna B (what the row, the reader, `SnoozeMenu` and `ItemSnooze` do, test count); the progress doc in the "Open items" sentence; `components/panel/` in "Folder structure" gains `ActionReader, SnoozeMenu, ItemSnooze`; in "Key Patterns" add:

```markdown
- **An action is read and answered in its reader.** `ActionList` draws one short row per action (`actionParts` gives the title, also for old actions without one); a click opens `ActionReader`, which takes the item panel's place like `FileReader` (the panel stays mounted and hidden, the side panel is wide). An answer is one update that sets `done_at` with `answer` or `answer_text` (`answerAction`); "Breyta svari" reopens the action and the database clears the answer. Snooze is one update of `snoozed_until` and `snooze_reason`, on the action or on the card (`SnoozeMenu`). The Icelandic strings of `vinnubord.panel.act` are written by hand and pinned in `.is.cache.json`: do not retranslate them.
```

- [ ] **Step 3: `docs/progress/24-nuna-b.md`** in the shape of `20-radathak.md`. "What Heimir checks": on huginn.pro open a card with a handtak of his, read it in the reader, press Fresta and "Taka upp núna" on one; on his phone that the answer buttons are not covered by the keyboard when a note is typed (iOS keyboard, the only thing Claude cannot test).

- [ ] **Step 4: Commit.** `git commit -m "docs(vinnubord): núna B, actions on the web"`

---

## Merge

As in plan A1: Fable review of `git diff main...HEAD` until clean, rebase, `npm run test`, `npm run build`, `git push origin HEAD:main`, remove the worktree and the branch. After Vercel has deployed, open huginn.pro as the smoke user and confirm one card's Staða tab shows the short rows.

## Huginn writes (the controller, not an implementer)

Every command carries `--project metta`. At the start: `plan set 4632529a --status building`. As soon as the merge is live, an action for Heimir, written the old way (plan D brings the new rules to the skill): owner H, body in three parts: the heading "Prófa handtökin á vefnum", then "Handtök opnast nú í lesara á huginn.pro. Opnaðu eitt af þínum, lestu það og prófaðu Fresta og Taka upp núna. Prófaðu líka í símanum að skrifa athugasemd við svar og gá hvort lyklaborðið hylur hnappana.", then "Ráðlegging: segðu Claude hvað þarf að laga í útliti eða orðalagi, hann tekur það í sömu lotu og plan C." Then the progress file with `file add`, rulings, and `plan set 4632529a --status done`.
- Last, after `plan set ... done` (the trigger clears the card's next step and prompt): write the next step and the prompt for the next plan on the card, verbatim from `docs/superpowers/plans/2026-12-07-nuna-prompts.md`, with `item set 03a9bf9a --project metta --status ready --next-step ".." --next-prompt-file <file>`.

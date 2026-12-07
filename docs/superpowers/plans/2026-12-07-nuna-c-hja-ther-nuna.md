# Núna C: the list "Hjá þér núna". Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One button in the top bar opens a list of everything that waits on the viewer today, across cards, and each line opens in the reader where it is answered, with "Næsta handtak" walking the list.

**Architecture:** The list is a fourth content of the side panel (beside item, module and box), drawn by `MinePanel` from `mineNow`, `mineSnoozed` and `mineDone` in `lib/mine.ts`. An action line opens the `ActionReader` of plan B with the list as its sequence; a question line opens a small `QuestionReader` built from the same classes; a card line opens the card. `BoardPage` owns which line is open, so the panel can be wide and Esc can step back.

**Tech Stack:** React 19, TypeScript, react-i18next, plain CSS with tokens, vitest.

**Spec:** `docs/superpowers/specs/2026-12-07-nuna-og-handtok-design.md`, section 8 ("Hjá þér núna") and section 6 (`mineNow`). The approved prototype (outside this repo): `D:/Claude Code/metta2/metta2_new/.superpowers/brainstorm/5504-1796644821/content/handtok-lesari.html`. Huginn card `03a9bf9a`. Plan C of five. **Needs plan B on main.**

## Global Constraints

- No migration, no CLI change, no new write: every answer and snooze goes through the functions plan B added to `lib/api.ts` and the existing `answerQuestion`.
- Tokens in `:root`, rules reference tokens only. Strings by hand in `en.json` and `is.json` with the Icelandic given here, pinned in `.is.cache.json` as in plan B; do not run `npm run translate`.
- The number on the button is `mineNow(...).length`: the same number `huginn pull --brief` prints for the viewer.
- No coloured left rails, no tinted bordered boxes. Touch targets at least `--hg-touch`.
- No em dashes and no hyphen dashes as punctuation. Commit prefix and scope as in `CLAUDE.md`, with a `Co-Authored-By:` trailer. Worktree: `git worktree add .superpowers/wt/nuna-c -b nuna-c`.
- Browser verification on the worktree's preview (port 4173) as the smoke user (the Claude service user), on scratch cards made for the task. The list of the service user is what is tested. Never answer or snooze a real action of Heimir or Árni.
- Implementer budget per dispatch: at about 60 tool calls or 150k context, commit what is green and report DONE_WITH_CONCERNS with what is left.

## Size and profile

| Task | Files | Size |
| --- | --- | --- |
| 1. Rules for the two folded groups | `lib/mine.ts`, `lib/mine.test.ts` | S |
| 2. The panel, the question reader and the button | `components/MinePanel.tsx` (new), `components/panel/QuestionReader.tsx` (new), `components/TopBar.tsx`, `pages/BoardPage.tsx`, `vinnubord.css`, `en.json`, `is.json`, `.is.cache.json` | L |
| 3. Screenshots and docs | `scripts/hg-shots.mjs`, `CLAUDE.md`, `docs/progress/25-nuna-c.md` (new) | S |

Task 2 is L by file count and cannot be split: the button, the panel state in `BoardPage` and the panel itself only compile and can only be judged together, and three of the eight files are strings. Not a small task (the top bar and the side panel are shared). Full profile. Task 1 on Sonnet, Task 2 on Opus with an Opus review, Task 3 on Sonnet.

## Review Focus

1. The list open, then a card picked on the board: the list must give way to the card, and the reader state must not leak into the card's panel. Test: Task 2 Step 5, third bullet.
2. The last line answered: the reader must end on "Til baka í listann" and the list must show "Ekkert bíður þín núna." without a blank panel.
3. A line whose card is closed by someone else while the list is open must disappear without an error.
4. With the list open and the file reader or the board search in use, Esc must still step back one level at a time.
5. Below 768 px the list is a bottom sheet like the item panel and its rows must not be covered by the home bar (`--hg-safe-bottom`).

---

### Task 1: Rules for the two folded groups

**Interfaces:**
- Produces, `lib/mine.ts`:

```ts
export const MINE_DONE_DAYS = 7
// The viewer's open actions that do not show in mineNow because they are snoozed
// or sit on a card snoozed by its own day. Soonest wake day first, then id.
export function mineSnoozed(board: MineBoard, userId: string, today: string): { action: Action; item: Item; until: string; reason: string | null }[]
// The viewer's actions closed in the last MINE_DONE_DAYS days, not cancelled, newest first.
export function mineDone(board: MineBoard, userId: string, now: number): { action: Action; item: Item }[]
```

- [ ] **Step 1: Tests in `mine.test.ts`.**
  - `mineSnoozed`: an open action of mine snoozed to `'2026-12-14'` is listed with `until: '2026-12-14'` and its reason; an open action of mine that is not snoozed, on a card whose own `snoozed_until` is `'2026-12-20'`, is listed with `until: '2026-12-20'` and the card's reason; when both the action and the card are snoozed the later day wins; a snoozed action on a parked or closed card is not listed; an action of another owner is not listed; two entries sort by `until`.
  - `mineDone` with `now = Date.parse('2026-12-07T12:00:00Z')`: an action of mine closed on `2026-12-05` is listed; one closed on `2026-11-29` is not; a cancelled one is not; an action whose item is not in `board.items` is not; newest `done_at` first.

- [ ] **Step 2: Run, fail, implement, run, commit.** `git commit -m "feat(vinnubord): the snoozed and done groups of the mine list"`

Verification set: `npx vitest run src/vinnubord/lib/mine.test.ts`, `npx tsc -b`.

---

### Task 2: The panel, the question reader and the button

**Interfaces:**
- Consumes: `mineNow`, `mineSnoozed`, `mineDone`, `MineLine` (`lib/mine.ts`); `ActionReader` (plan B, props `action, item, participants, today, sequence, onGo, onBack, onOpenItem, backLabel`); `actionParts`, `answerView`, `paragraphs` (`lib/actions.ts`); `answerQuestion` (`lib/api.ts`); the row classes `hg-act`, `hg-act-row`, `hg-act-open`, `hg-act-main`, `hg-act-title`, `hg-act-meta`, `hg-kind`, `hg-act-quiet` and the reader classes `hg-reader`, `hg-reader-bar`, `hg-ar-*` of plan B.
- Produces:

```tsx
// components/MinePanel.tsx
export type MineOpen = { kind: 'action' | 'question'; id: string } | null
type Props = {
  data: BoardData
  viewerId: string
  day: BoardToday
  now: number
  reading: MineOpen
  onRead: (line: MineOpen) => void
  onOpenItem: (itemId: string) => void     // closes the list and opens the card
}
export function MinePanel(props: Props): JSX.Element

// components/panel/QuestionReader.tsx
type Props = { question: Question; item: Item; participants: Participant[]; hasNext: boolean; onNext: () => void; onBack: () => void; onOpenItem: () => void }
export function QuestionReader(props: Props): JSX.Element
```

- [ ] **Step 1: Strings.** Under `vinnubord` add the object `mine` (English, Icelandic):

| Key | en | is |
| --- | --- | --- |
| `button` | With you now ({{count}}) | Hjá þér núna ({{count}}) |
| `label` | With you now | Hjá þér núna |
| `count_one` | {{count}} action | {{count}} handtak |
| `count_other` | {{count}} actions | {{count}} handtök |
| `lead` | What only you can answer or do. Snoozed and done are folded below. | Það sem þú einn getur svarað eða gert. Frestað og afgreitt er brotið saman neðst. |
| `empty` | Nothing waits on you now. | Ekkert bíður þín núna. |
| `snoozed` | Snoozed ({{count}}) | Frestað ({{count}}) |
| `done` | Dealt with in the last 7 days ({{count}}) | Afgreitt síðustu 7 daga ({{count}}) |
| `set` | set {{when}} | sett {{when}} |
| `itemLine` | {{title}} waits on you | {{title}} bíður þín |
| `itemLineMeta` | Nothing of yours is written on this card. Open it to see what it needs. | Ekkert er skrifað á þig á þessu spjaldi. Opnaðu það til að sjá hvað það þarf. |
| `question` | Question from {{name}} | Spurning frá {{name}} |
| `nextLine` | Next | Næsta |

  The count line of the head uses `count` with the number of lines (a question and a card line count as one each; the word stays "handtök").

- [ ] **Step 2: Styles.** Tokens, after the block plan B added:

```css
  /* ---------- Mine list ---------- */
  --hg-mine-head-pad: 20px 22px 14px;
  --hg-mine-eyebrow-size: 12px;
  --hg-mine-eyebrow-track: 0.06em;
  --hg-mine-count-size: 22px;
  --hg-mine-lead-size: 13px;
  --hg-mine-body-pad: 16px 22px 24px;
  --hg-mine-badge-min: 20px;
  --hg-mine-badge-size: 11px;
  --hg-mine-badge-pad: 0 6px;
  --hg-mine-btn-gap: 6px;
```

  Rules, at the end of the panel rules:

```css
.hg-mine { display: flex; flex-direction: column; flex: 1; min-height: 0; }
.hg-mine-head { flex: none; padding: var(--hg-mine-head-pad); border-bottom: 1px solid var(--hg-line); }
.hg-mine-eyebrow { font-size: var(--hg-mine-eyebrow-size); font-weight: 800; letter-spacing: var(--hg-mine-eyebrow-track); text-transform: uppercase; color: var(--hg-coral); }
.hg-mine-count { margin: 2px 0 0; font-size: var(--hg-mine-count-size); font-weight: 800; }
.hg-mine-lead { margin: 4px 0 0; font-size: var(--hg-mine-lead-size); color: var(--hg-ink-3); }
.hg-mine-body { flex: 1; min-height: 0; overflow: auto; overscroll-behavior: contain; padding: var(--hg-mine-body-pad); padding-bottom: calc(24px + var(--hg-safe-bottom)); }
.hg-mine-empty { padding: 28px 0; color: var(--hg-ink-3); text-align: center; }
.hg-mine-btn { width: auto; display: inline-flex; align-items: center; gap: var(--hg-mine-btn-gap); padding: 0 10px; }
.hg-mine-badge {
  min-width: var(--hg-mine-badge-min); height: var(--hg-mine-badge-min); display: inline-grid; place-items: center; padding: var(--hg-mine-badge-pad);
  border-radius: 999px; background: var(--hg-coral); color: var(--hg-board); font-size: var(--hg-mine-badge-size); font-weight: 800;
}
.hg-mine-badge:empty { display: none; }
```

- [ ] **Step 3: `QuestionReader`.** The same frame as `ActionReader`: bar with a ghost button `vinnubord.panel.act.toList` and nothing else; body with `<h3 className="hg-ar-title">` holding `actionParts({ title: null, body: question.body, advice: null }).title`, the meta row (`<span className="hg-kind hg-kind-text">` with `act.kind.text`, a button with the card title that calls `onOpenItem`, `mine.question` with the asker's display name, `formatStampShort(question.created_at)`), the body paragraphs when they differ from the title; answer area: while unanswered, the label `act.answerHead`, a `<textarea>` with `act.textPlaceholder` and the primary big button `act.send` (disabled while the trimmed text is empty or busy) that calls `answerQuestion(question.id, text.trim())`; once `question.answer` is set, the label `act.theAnswer`, the answer as `hg-ar-result hg-ans-text`, and a primary button: `act.next` calling `onNext` when `hasNext`, else `act.toList` calling `onBack`.

- [ ] **Step 4: `MinePanel`, the button and `BoardPage`.**
  - `MinePanel`: `const lines = mineNow(data, viewerId, day.today)`, `const later = mineSnoozed(...)`, `const done = mineDone(data, viewerId, now)`.
    - When `reading` names an action found in `data.actions` (open or closed, so the answered state shows): render `<ActionReader key={id} action item={its item} participants today={day.today} sequence={lines.filter((l) => l.kind === 'action').map((l) => l.action.id)} onGo={(id) => onRead({ kind: 'action', id })} onBack={() => onRead(null)} onOpenItem={() => onOpenItem(item.id)} backLabel={t('vinnubord.panel.act.toList')} />`. When its row or its item is gone, call `onRead(null)` in an effect and render the list.
    - When `reading` names a question found in `data.questions`: `<QuestionReader ... hasNext={lines.some((l) => !(l.kind === 'question' && l.question.id === id))} onNext={() => onRead(nextOf(lines, id))} />` where the next line is the first action or question line that is not this one (a card line is skipped), or `null`.
    - Otherwise the list:

```tsx
<div className="hg-mine">
  <header className="hg-mine-head hg-pn-head">
    <div className="hg-mine-eyebrow">{t('vinnubord.mine.label')}</div>
    <h2 className="hg-mine-count">{t('vinnubord.mine.count', { count: lines.length })}</h2>
    <p className="hg-mine-lead">{t('vinnubord.mine.lead')}</p>
  </header>
  <div className="hg-mine-body hg-pn-body">
    {lines.length > 0 ? <ul className="hg-pn-list">{lines.map(row)}</ul> : <p className="hg-mine-empty">{t('vinnubord.mine.empty')}</p>}
    {later.length > 0 && <details className="hg-details"><summary>{t('vinnubord.mine.snoozed', { count: later.length })}</summary><ul className="hg-pn-list">{later.map(snoozedRow)}</ul></details>}
    {done.length > 0 && <details className="hg-details"><summary>{t('vinnubord.mine.done', { count: done.length })}</summary><ul className="hg-pn-list">{done.map(doneRow)}</ul></details>}
  </div>
</div>
```

    A row is the `li.hg-act` of plan B without the check box: the avatar shows the viewer's short; the title is `actionParts(action).title` for an action, the same clip rule applied to the question body for a question, `mine.itemLine` for a card line; the meta line is `<card title> · <mine.set with formatStampShort(at)>` (for a card line: `mine.itemLineMeta`); the kind chip is `act.kind.<kind>` for an action, `act.kind.text` for a question, `act.kind.item` for a card line. A click on an action or question row calls `onRead`, on a card row `onOpenItem(item.id)`. Snoozed rows are quiet with the meta `Kemur aftur <dagur> · <reason> · <card title>` and open the reader; done rows are quiet with the answer as in plan B's closed row, then `· <card title>`, and open the reader.
  - `TopBar`: new props `mineCount: number`, `mineOpen: boolean`, `onToggleMine: () => void`. In `.hg-top-b`, before the Kassi button:

```tsx
<button
  type="button"
  className={`hg-icon-btn hg-mine-btn${mineOpen ? ' hg-on' : ''}`}
  aria-label={t('vinnubord.mine.button', { count: mineCount })}
  aria-pressed={mineOpen}
  onClick={onToggleMine}
>
  <svg viewBox="0 0 16 16" aria-hidden="true">
    <path d="M3 4.5h10M3 8h10M3 11.5h6" />
    <path d="M11 11.5l1.5 1.5 2.5-3" />
  </svg>
  <span className="hg-mine-badge">{mineCount > 0 ? mineCount : ''}</span>
</button>
```

    The button stays visible in the narrow top bar (it is not hidden below 1024 px like the Kassi button).
  - `BoardPage`: `const [mineOpen, setMineOpen] = useState(false)` and `const [mineReading, setMineReading] = useState<MineOpen>(null)`. `select`, `openModule` and `openZone` also `setMineOpen(false)` and `setMineReading(null)`. `toggleMine`: when opening, `select(null)` first, then `setMineOpen(true)`; when closing, both states are cleared. `closePanel` clears both. `const mineCount = useMemo(() => (loaded ? mineNow(data, viewerId, day.today).length : 0), [loaded, data, viewerId, day])`. `PanelShell`: `open` is also true when `mineOpen`; `wide` is also true when `mineReading !== null`; `onEscape`: with `mineReading` set it clears it, else as today; `label` is `vinnubord.mine.label` when the list is open. The panel's children: `mineOpen ? <MinePanel key="mine" data={data} viewerId={user.id} day={day} now={now} reading={mineReading} onRead={setMineReading} onOpenItem={pick} /> : selectedItem ? ...` (the rest as today; `pick` is the function the module panel already uses to open a card, which calls `select`, which now closes the list). The list drawer is hidden while `mineReading` is set, like with the other readers.

- [ ] **Step 5: Walk it** on the preview at 1440 by 900 and 390 by 844, as the smoke user. Make two scratch cards with the CLI (`--project metta`, titles `Prófanir: listi eitt` and `Prófanir: listi tvö`, waiting on C): on the first a `yesno` and a `check` action for C and one question to C (`question ask <id> --to C --body "Hvaða litur?"`); on the second one `text` action for C snoozed a week ahead. Note the number on the button before and after: it rises by three.
  - Open the list: the three new lines are there among the service user's own, the snoozed one is under "Frestað"; the count in the head equals the badge and equals `node cli/huginn.mjs pull --brief --project metta` for Claude.
  - Open the yesno line, answer Já, "Næsta handtak" opens the next action line; "Til baka í listann" shows the answered one under "Afgreitt síðustu 7 daga" with `Já`.
  - With the list open, click a card on the board: the list closes and the card's panel opens on its Staða tab, no reader open. Open the list again: it is the list, not a reader.
  - Open the question line, answer it: it leaves the list and the badge drops by one.
  - "Opna spjaldið" in a reader (the card name in the meta row) opens that card and closes the list.
  - Esc with a reader open goes back to the list, a second Esc closes the panel.
  - Drop one scratch card from the CLI while the list is open: its lines disappear, no error in the console.
  - At 390 by 844 the list is a bottom sheet and the last row clears the home bar.
  Take screenshots of the list and of the reader opened from it at both widths. Drop both scratch cards (`item set <id> --status dropped --force`).

- [ ] **Step 6: Commit.** `npm run test`, `npm run build`, then `git commit -m "feat(vinnubord): the list Hjá þér núna, across cards, with the reader and next"`

Verification set: `npm run test`, `npm run build`, the walk of Step 5 on `/p/metta` at the two widths. Nothing else.

---

### Task 3: Screenshots and docs

- [ ] **Step 1: `scripts/hg-shots.mjs`.** Add `14-mine` (the list open) to the phone and tabletLand runs. Read only.

- [ ] **Step 2: `CLAUDE.md`.** A "Current state" bullet for Núna C; the progress doc in the "Open items" sentence; `MinePanel` in the components line and `QuestionReader` in `components/panel/` of "Folder structure"; in "Key Patterns", after the bullet plan B added:

```markdown
- **"Hjá þér núna" is the fourth panel content.** The top bar button (`.hg-mine-btn`) shows `mineNow(...).length`, the same number `pull --brief` prints for the viewer, and opens `MinePanel` in the side panel: the viewer's active actions, open questions and cards that wait on them with nothing of theirs on them, then the snoozed and the recently done ones folded. `BoardPage` owns `mineOpen` and `mineReading`; picking a card, a module or a box closes the list. An action opens the same `ActionReader` as on a card with the list as its sequence, a question opens `QuestionReader`, a card line opens the card.
```

- [ ] **Step 3: `docs/progress/25-nuna-c.md`** in the shape of `20-radathak.md`. "What Heimir checks": the button and the list on huginn.pro and on his phone, and that the number matches the session start line of the next metta session.

- [ ] **Step 4: Commit.** `git commit -m "docs(vinnubord): núna C, the mine list"`

---

## Merge

As in plan A1. After Vercel has deployed, open huginn.pro as the smoke user and confirm the button and the list.

## Huginn writes (the controller, not an implementer)

Every command carries `--project metta`. At the start: `plan set 9a7ec7d0 --status building`. After the merge: an action for Heimir (owner H, written as in plan B's Huginn section) with the heading "Prófa listann Hjá þér núna", the text "Nýr hnappur efst á huginn.pro opnar lista yfir allt sem bíður þín í dag, þvert á spjöld. Opnaðu hann í tölvu og í síma, svaraðu einu handtaki og farðu í það næsta." and "Ráðlegging: segðu Claude hvað vantar eða truflar, áður en verklag lotanna (plan D) fer að treysta á listann." Then the progress file with `file add`, rulings, `plan set 9a7ec7d0 --status done`.
- Last, after `plan set ... done` (the trigger clears the card's next step and prompt): write the next step and the prompt for the next plan on the card, verbatim from `docs/superpowers/plans/2026-12-07-nuna-prompts.md`, with `item set 03a9bf9a --project metta --status ready --next-step ".." --next-prompt-file <file>`.

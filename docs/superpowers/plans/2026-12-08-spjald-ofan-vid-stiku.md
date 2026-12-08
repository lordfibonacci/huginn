# On a phone the panel sheet ends above the bottom bar. Implementation Plan

> **For agentic workers:** small task profile (global rules): one implementer, one Opus code review, the Fable final review, fixes, push. Steps use checkbox (`- [ ]`) syntax.

**Goal:** On a phone, Hjá þér and a card (every `PanelShell` sheet) end above the bottom bar, so the bar always shows and the same button that opened Hjá þér or the list closes it again. The filter and new item sheets keep rising over the bar.

**Why:** Heimir, 8 December 2026, after trying the bottom bar of plan `2026-12-08-haus-og-nedri-stika.md` on his phone: the list and Hjá þér covered the footer. Asked to choose between a Loka button at the bottom (like Síur) and ending above the bar, he chose "Enda ofan við stikuna". The list already ends above the bar (`top:hg` checks it); the `PanelShell` sheet sits at `bottom: 0` and covers it. Huginn card `4184105d`.

**Architecture:** CSS only, plus the sheet's height fallback in `PanelShell.tsx`. A root token `--hg-bot-total` holds the bar with its safe area. `.hg-panel-sheet` sits at `bottom: var(--hg-bot-total)`, its height leaves the bar out, and it sets `--hg-safe-bottom: 0px` inside (the bar carries the safe area, as in `.hg-board-wrap`). Because `--hg-bot-total` is resolved on `:root`, the zero inside the sheet does not reach it. The bar gets `position: relative; z-index: var(--hg-bot-z)` (35), above the panel (30) and below the menus (40) and the new item and filter sheets (50), so a sheet that slides closed or is dragged down passes behind the bar.

Ruling (Claude): every `PanelShell` sheet ends above the bar, not only Hjá þér. A card opened from the Hjá þér list replaces it in the same shell; if only Hjá þér ended above the bar the sheet would jump 68 px at that tap. Cost if wrong: a card sheet is 68 px shorter on a phone.

## Global Constraints

- No migration, no CLI change. Every CSS value is a `--hg-*` token on `:root`; rules read only tokens. No em dashes or hyphen dashes as punctuation, comments too. Code and text below are verbatim.
- Build in a worktree: `git worktree add .superpowers/wt/stika -b spjald-ofan-vid-stiku` from the main checkout, `npm install`, copy `.env`. Never switch the branch of the main checkout.
- Browser checks on the worktree's preview, port 4181 (`npm run preview -- --port 4181 --strictPort`, `SITE=http://localhost:4181`). Read only.

## Size

| Task | Files | Size |
| --- | --- | --- |
| 1. Sheet above the bar | `src/vinnubord/vinnubord.css`, `src/vinnubord/components/PanelShell.tsx`, `src/vinnubord/components/BottomBar.tsx` (comment), `scripts/hg-top.mjs` | S |
| 2. Docs | `CLAUDE.md`, `docs/progress/37-haus-og-nedri-stika.md`, the spec | S |

Small task: 4 code files, about 40 changed lines, no migration, no shared component used by more than one route (`PanelShell` and `BottomBar` are board route only), one verification set.

---

### Task 1: Sheet above the bar

- [ ] **Step 1: tokens.** In `src/vinnubord/vinnubord.css`, in the `/* ---------- Bottom bar (phones) ---------- */` token group, after the line `--hg-bot-h: 68px;`, add:

```css
  /* The bar with its safe area. A phone panel sheet ends above it. Resolved
     here on :root, so a sheet that sets --hg-safe-bottom to 0 still reads the
     real inset through it. */
  --hg-bot-total: calc(var(--hg-bot-h) + var(--hg-safe-bottom));
  /* Above the panel sheet (--hg-panel-z), so a sheet sliding closed passes
     behind the bar; below the menus and the filter and new item sheets. */
  --hg-bot-z: 35;
```

- [ ] **Step 2: the sheet.** Replace the comment above `.hg-panel-sheet {` and the rule itself (from `/* The sheet is anchored to the bottom at full height and pushed down by` through the closing brace of `.hg-panel-sheet {`) with:

```css
/* The sheet is anchored above the bottom bar at full height and pushed down
   by --hg-sheet-offset px: 0 at full, 45% of its height at half, its whole
   height when closed. Only transform animates, so the content never
   relayouts while it moves. The bottom bar lies above it (--hg-bot-z) and
   carries the safe area, so nothing inside adds it again. */
.hg-panel-sheet {
  left: 0; right: 0; bottom: var(--hg-bot-total); border-bottom: none;
  border-radius: var(--hg-radius-sheet) var(--hg-radius-sheet) 0 0;
  height: calc(100dvh - var(--hg-sheet-top) - var(--hg-safe-top) - var(--hg-bot-total));
  transform: translateY(calc(var(--hg-sheet-offset, 100000) * 1px));
  padding-left: var(--hg-safe-left); padding-right: var(--hg-safe-right);
  transition: transform var(--hg-dur-panel) var(--hg-ease);
  --hg-safe-bottom: 0px;
}
```

- [ ] **Step 3: the bar.** Replace the comment above `.hg-bot {` (from `/* ---------- Bottom bar: the buttons of a phone, under the board ----------` through `rises over it. It carries the bottom safe area for the whole page. */`) with:

```css
/* ---------- Bottom bar: the buttons of a phone, under the board ----------
   Rendered below 768 px only (BoardPage). A flex child after the board, so
   the board ends above it. The panel sheet (a card, Hjá þér) ends above it
   too and passes behind it (--hg-bot-z over --hg-panel-z); the filter and
   new item sheets (--hg-new-z) rise over it. It carries the bottom safe area
   for the whole page. */
```

and in `.hg-bot {` replace `flex: none; display: flex;` with `position: relative; z-index: var(--hg-bot-z); flex: none; display: flex;`.

- [ ] **Step 4: the top bar comment.** In the comment above `.hg-top {`, replace `(--hg-menu-z) open above the side panel, while the phone bottom sheet at full` / `height still covers the bar itself. */` with `(--hg-menu-z) open above the side panel, while the phone panel sheet at full` / `height still covers the lowest pixels of the bar. */` (two lines, same wrap).

- [ ] **Step 5: `PanelShell.tsx`.** Replace `sheetMaxFallback` and the comment above it with:

```tsx
// Full sheet height in px before the sheet has been measured, from the CSS
// tokens on :root: the screen less the sheet top and the bottom bar. It
// leaves out the safe areas, which getPropertyValue cannot resolve (it
// returns the raw env() text). Once the aside is laid out as a sheet its own
// offsetHeight is used instead.
function sheetMaxFallback(): number {
  const root = getComputedStyle(document.documentElement)
  const top = parseFloat(root.getPropertyValue('--hg-sheet-top')) || 0
  const bar = parseFloat(root.getPropertyValue('--hg-bot-h')) || 0
  return Math.max(0, window.innerHeight - top - bar)
}
```

- [ ] **Step 6: `BottomBar.tsx`.** In the comment above `export function BottomBar`, replace `it (zoom control, toast, list) end above it; a sheet rises over it.` with `it (zoom control, toast, list) end above it, and so does the panel sheet (a card, Hjá þér); the filter and new item sheets rise over it.` and rewrap the comment so no line passes about 80 characters.

- [ ] **Step 7: `scripts/hg-top.mjs`.** In `phone()`, replace these five lines:

```js
  await page.locator('.hg-bot-mine').click()
  await page.waitForTimeout(600)
  check(w, 'the mine list opens from the bottom bar', await page.locator('.hg-mine').isVisible())
  await page.keyboard.press('Escape')
  await page.waitForTimeout(500)
```

with:

```js
  // Heimir 2026-12-08: the mine list ends above the bottom bar, and the same
  // button closes it again.
  await page.locator('.hg-bot-mine').click()
  await page.waitForTimeout(600)
  const mn = await measure(page)
  check(w, 'the mine list opens from the bottom bar and ends above it', (await page.locator('.hg-mine').isVisible()) && mn.panel !== null && mn.panel.bottom <= mn.bot.top + 1, JSON.stringify({ panel: mn.panel?.bottom, bot: mn.bot.top }))
  await page.locator('.hg-bot-mine').click()
  await page.waitForTimeout(600)
  check(w, 'the bottom bar closes the mine list', (await page.locator('.hg-panel-open').count()) === 0)
```

- [ ] **Step 8: verify.** `npm run test`, `npm run build`, preview on 4181, `SITE=http://localhost:4181 npm run top:hg` (expected: no FAIL, last line `ok 103/103`: three phone widths gain one check each), `SITE=http://localhost:4181 npm run shots:hg phone` (runs to the end). Read `.playwright-mcp/shots/phone-14-mine.png` and `phone-5-panel.png`: the sheet ends above the five buttons, which show whole. Nothing else needs checking by the implementer.

- [ ] **Step 9: commit.** `fix(vinnubord): on a phone the panel sheet ends above the bottom bar`, with the `Co-Authored-By:` trailer.

### Task 2: Docs

- [ ] **Step 1: spec.** In `docs/superpowers/specs/2026-12-08-haus-og-nedri-stika-design.md` replace the line `- Sheet (spjald, Hjá þér, síur, nýtt verk) rís yfir stikuna og hylur hana, eins og fullt sheet hylur efri hausinn í dag.` with `- Síur og nýtt verk rísa yfir stikuna og hylja hana. Spjald verks og Hjá þér enda ofan við hana, svo stikan sést alltaf og sami hnappur lokar aftur (Heimir 8. desember 2026, eftir fyrstu prófun á símanum).`

- [ ] **Step 2: `CLAUDE.md`.** In the Design System paragraph that begins `Top bar (2026-12-08, Haus og neðri stika;`, after the sentence about the bottom bar carrying the safe area (`.hg-board-wrap` setting `--hg-safe-bottom` to 0), add: `On phones the panel sheet (a card, a box, a module, Hjá þér) ends above the bottom bar as well: \`.hg-panel-sheet\` sits at \`bottom: var(--hg-bot-total)\` (the bar with its safe area, resolved on \`:root\`) and sets \`--hg-safe-bottom\` to 0 inside, and the bar (\`z-index: var(--hg-bot-z)\`, 35) lies above the panel (30), so a sheet sliding closed passes behind it. The filter and new item sheets (\`--hg-new-z\`) still rise over the bar.` If a sentence in that paragraph or in Key Patterns says a sheet covers the bottom bar, correct it to this. Read the paragraph in full first.

- [ ] **Step 3: progress doc.** In `docs/progress/37-haus-og-nedri-stika.md`: in Walk, the line about `phone-14-mine.png` becomes `- \`phone-4-filters.png\`: the filter sheet rises over the bottom bar and covers it. \`phone-14-mine.png\` (after the change below): the Hjá þér sheet ends above the bottom bar.` Add a section before "For Heimir to try":

```markdown
## After the merge

Heimir tried the bar on his phone on 8 December 2026: the Hjá þér sheet covered the bottom bar. He chose that it end above the bar, so the bar always shows and the same button closes it again (plan `docs/superpowers/plans/2026-12-08-spjald-ofan-vid-stiku.md`, commit <sha>). Every `PanelShell` sheet does so, a card included, so the sheet does not jump when a row of Hjá þér opens its card. The filter and new item sheets still cover the bar. `npm run top:hg` checks that the Hjá þér sheet ends above the bar and that the bar closes it.

The Android back button, which closes the app instead of what is open, is its own card (`627c6f1d`), for a Fable plan.
```

Put the Task 1 commit's short sha in place of `<sha>`.

- [ ] **Step 4: commit.** `docs(vinnubord): the panel sheet above the bottom bar`, with the trailer.

## Merge

After the Fable review of the branch is clean: `git fetch origin`, rebase on `origin/main` if it moved, `npm run test`, `npm run build`, `top:hg` on a fresh preview, `git push origin HEAD:main`, `git pull --ff-only` in the main checkout, remove the worktree and branch. After Vercel: `SITE=https://huginn.pro npm run top:hg`.

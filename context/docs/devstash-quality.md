# DevStash Notes: Quality (phases 28–30)

What to take from DevStash for these phases, adapted to the vault. Read by `/todo spec`. Sources and rules: `devstash-plan.md`. These are suggestions: the code and our screenshots win.

## 28 — System States

- A loading page with the same shape as the real one, so nothing jumps
- An error page with one sentence and a Try again button, without technical details
- A not-found page for an unknown type, collection or item, with a way back
- Every empty list says what to do next, not only "No items"

DevStash has the first two for the dashboard only. We want them for every route.

## 29 — UI & Accessibility Pass

Problems DevStash found late. Check each one here:

- **A second scrollbar** after scrolling a list. Hidden labels (`sr-only`) escaped from `main`, because it wasn't `relative`. Our `MainArea` isn't either; not tested yet
- **The header was wider than a phone's screen.** Test at 320px, not only 375px
- Text in the drawer and the Markdown editor was too small at 12–14px
- The sidebar didn't show which page is open
- A card's Copy button covered its text
- Light default scrollbars stood out in the dark theme
- Icon buttons need a name, and their state needs `aria-pressed`

## 30 — E2E Suite

DevStash has a plan for these tests but never added them. Its flows, without the sign-in:

1. **Create:** New Item, fill in, save. The dialog closes and the item is in the list
2. **Read:** open a card. The drawer shows content, tags and dates
3. **Update:** Edit shows the current values. Save, then check the drawer and the list
4. **Delete:** confirm. The drawer closes and the item is gone

Add for us, with each result also read from disk:

- Commit, then check `git log`
- Sync with a local remote, and a conflict resolved each way
- Search, then open a result

Each test gets its own throwaway vault, so the order doesn't matter.

# Phase 19a — Favorite, Pin and Copy

## Status

Completed

## Goals

Saving a flag, in `src/lib/vault/mutations.ts` (`updateItem`):

- A change of only `favorite` or `pinned` leaves `updatedAt` as it is. The rule is in `updateItem`, so a later edit form gets it too
- The file is renamed only when the title changes. Today every save renames a file whose name doesn't match its title, so one click on Favorite turned `snippets/big.md` into `snippets/code-big.md`

The toggle, for the drawer and the cards:

- `src/components/dashboard/FlagButton.tsx`: one toggle, used for Favorite and for Pin, with a label in the drawer and as an icon on a card. It changes at once with `useOptimistic`, sends the new value to `toggleFavorite` or `togglePinned`, and goes back with an error toast if the save fails

The action bar, below the drawer's header:

- `item-drawer/ItemActions.tsx`: Copy, Favorite and Pin, in the order of § Layout. It stays in place while the content scrolls
- Copy puts the same text on the clipboard as the card's Copy button. `CopyButton` is only an icon, so both use one shared function for the copy and its toast
- Remove `ItemMarkers` from `ItemHeader`. The two buttons show the same state

The cards, in `ItemCard.tsx`:

- Favorite and Pin take the place of the star and pin icons, in the grid and in the list. They sit above the title link, like the card's Copy button, and don't open the drawer
- `ItemMarkers.tsx` is then unused, so delete it, and correct the line about it in `context/docs/code-notes.md` § UI libraries
- On the dashboard an item can be in Pinned and in Recent. The clicked card changes at once, the other one after the save

The page behind the drawer:

- The list keeps its scroll position when an action refreshes the page. See § Notes for the tested way
- After the drawer closes, the focus goes back to the card. Pinning can move or remove that card, so look for another card of the same item, and otherwise focus the main area

Tests: `updatedAt` and the file name after a flag change, after a title change, and after both at once.

## Layout

```text
┌──────────────────────────────────────────┐
│ [icon]  Title                        [x] │
│         Snippet · React Patterns         │
├──────────────────────────────────────────┤
│ [Copy]  [★ Favorite]  [Pin]              │
├──────────────────────────────────────────┤
│ content, tags, details (scrolls)         │
└──────────────────────────────────────────┘
```

From `context/screenshots/dashboard-ui-drawer.png`. Delete and the Commit footer come in 19b.

```text
┌────────────────────────────────┐
│ [icon]  useDebounce hook  📌 ★ │
│ description                    │
│ #react #hooks      2d ago [⧉]  │
└────────────────────────────────┘
```

## States

| Control | Normal | On | Failed |
| --- | --- | --- | --- |
| Favorite | Outline star | Yellow, filled star | Goes back, with the reason in a toast |
| Pin | Outline pin | Filled pin | The same |
| Copy | Enabled | — | "Could not copy to the clipboard" |

- On a card, a button that is on always shows. One that is off shows faintly when the pointer is on the card or the focus is in it, and always on a touch screen. Its space is always kept, so the title doesn't move
- A card's button has the item's title in its name: "Favorite useDebounce hook"
- When a click removes the card, for example on `/favorites` or from Pinned, the focus goes to the main area
- The labels don't change. `aria-pressed` tells a screen reader whether a button is on
- Copy is disabled for an item without content
- The buttons stay usable while a save runs, so a quick second click works. The last click wins
- The drawer stays open when the item leaves the list, for example after removing a favorite on `/favorites`
- 375px: all three buttons fit on one row in the drawer. In the list view the title keeps at least 120px; hide the updated date there if it doesn't

## Open Questions

Defaults stand unless changed at load:

- Does a favorite or a pin change `updatedAt`? **Answer: no**, because "Recently updated" would move an item that nobody edited
- Snippets and commands then have two Copy buttons, in the bar and on the code. Keep both? Default: yes. The bar stays in place while long code scrolls, and the code block is also used inside notes
- Favorite and Pin on the cards too? **Answer: yes**, so an item doesn't have to be opened first. The default was the drawer only

## Out of Scope

- Delete and Commit in the drawer: 19b
- Edit: phase 20. No button for it yet
- The extra Back step after a refresh with the drawer open (`context/docs/code-notes.md` § Address and scroll)

## Notes

- Depends on: 18b
- Already there: `toggleFavorite` and `togglePinned` in `src/actions/vault.ts`. They take the new value, not "flip it", and refresh the page
- Scroll, tested on Next.js 16.5.1 on 2026-12-14 with a temporary button on the dashboard scrolled to 350:
  - Without a fix: 0 after the first save, and still 0 after closing
  - With a `scroll` listener on `<main>` while the drawer is open, which puts the old position back: every painted frame stayed at 350, and it was 350 after closing
  - It is safe because the user can't scroll the list behind an open drawer. Every scroll in that time comes from Next.js, or from a list that got shorter
  - Update `context/docs/code-notes.md` § Address and scroll with it
- With the drawer closed, a refresh already keeps the scroll position (`context/docs/code-notes.md` § Address and scroll), so the cards need nothing for it
- Also seen in that test: on `/favorites` the drawer stays open after removing the favorite, as `linkedItem` still finds the item. After Back, the card shows the new star
- Constraints:
  - A conflicted item refuses the save with `PATH_CONFLICTED`. Its message is long, so check that the toast shows all of it above the drawer
  - Git work is never optimistic, only these two flags
- Verification:
  - **This phase writes: use a throwaway vault with `git init`**, never the user's own
  - Favorite, then pin, on the dashboard scrolled down: the star changes at once, the list doesn't move, and the cards and the sidebar count are right
  - The same from a card, in the grid and in the list: the drawer stays closed, and the other card of the same item follows
  - Read the file back: only the flag's line changed, and the file kept its name
  - Click Favorite quickly several times, and check that the file matches the last click
  - Make the save fail, with a broken `.devvault/config.json` and with a conflicted item: the button goes back and the toast says why
  - Keyboard: Tab reaches the buttons, Space toggles, and the focus stays on the button
  - Cards: a button that is off is easy to find with the pointer, with Tab and on a touch screen, and cards in one row keep the same size
  - 1280px and 375px, no console errors. `npm run check` passes
- **Deviations recorded during implementation**:
  - In the list view the updated date is hidden below 640px. With the two buttons the title had 85px there; now it has 177px
  - `src/hooks/useKeepScroll.ts` holds the scroll position. It uses `useLayoutEffect`, so a link in the drawer still opens the next page at the top
  - `<main>` can now take the focus from code (`tabIndex={-1}`, `src/lib/focus-main.ts`). It gets the focus when the card under it is gone
  - If DevVault itself can't be reached, the button goes back with "Could not reach DevVault. Check that it is still running." The other messages come from the server
  - A favorite on a hand-written note can also add the blank line after the frontmatter, because DevVault always writes a file in its own form
  - The extra Back step was out of scope, but every save in the drawer caused it, so it is fixed here: `useItemParam` puts its mark back after a refresh
  - Known and left: the drawer closes only after a running save has finished (`context/docs/code-notes.md` § Address and scroll)

# Phase 24 — Command Palette

## Status

Completed

## Goals

Cmd+K on a Mac, Ctrl+K elsewhere, opens one box that finds items and collections, goes to a page or runs an action.

- Add `cmdk` (1.1.1) and write `src/components/ui/command.tsx` after the shadcn `command` for `radix-nova`
- `src/hooks/useSync.ts`, shaped like `useCommit`: the sync call and its toasts move out of `SyncButton.tsx`. `GitPanelContext` gains `isSyncing` and `sync`, so the palette and both Sync buttons are busy together. A server that can't be reached gives `UNREACHABLE_MESSAGE`; today `SyncButton` catches nothing
- `goToItem(router, id)` in `src/hooks/useItemParam.ts`: opens the item on this page when a drawer is mounted (`listeners` isn't empty), otherwise goes to `/?item=<id>`. `HeaderSearch` uses it too, so the `hasItemDrawer` prop goes away
- `src/lib/command-palette/entries.ts` (no vault imports, with tests): the actions, the pages and the collections that match a query, with `foldForSearch`, so `gorev` finds `Görev`
- `src/lib/command-palette/shortcut.ts` (with tests): is this key press the shortcut, and what is it called (`⌘K` or `Ctrl K`)
- `src/components/dashboard/CommandPalette.tsx`, opened from `DashboardShell`, with its parts in `dashboard/command-palette/`. Items come from `useItemSearch`, which 23b already built, and their rows use `TypeIcon` and `MarkedText`
- The search box in the header shows the shortcut at its right end. It is a button that opens the palette, hidden on touch screens and while the box holds text

## Groups

In this order:

| Group | Entries | Without a query | With a query |
| --- | --- | --- | --- |
| Actions | New Item, New Collection, Commit, Sync | All | By name |
| Collections | Every collection, opens its page | Hidden | By name, at most 5 |
| Go to | Dashboard, Favorites, All Collections, Settings, the seven types | All | By name |
| Items | Opens the item's drawer | Hidden | From the server, from 2 characters, at most 20 |

## States

| State | What shows |
| --- | --- |
| Just opened | Actions and Go to, the first row marked, the focus in the box |
| Items still loading after 300 ms | "Searching…" in the Items group; the other groups stay usable |
| Searching again | The last items stay until the new ones come |
| Nothing matches in any group | "Nothing matches "<query>"" |
| Vault not readable (503), or the search failed | The message in the Items group; the other groups stay usable |
| Nothing to commit, or no remote to sync with | Commit or Sync is greyed out, with the Git state beside it (`git.summary`) |
| A commit or sync is running | That row is greyed out and says "Committing…" or "Syncing…" |

## Behaviour

- Up and Down wrap around, Enter runs the marked row, Escape or the shortcut closes the palette. It opens empty every time
- The first row is marked until the user moves. After that the mark stays on its row, and goes back to the first when that row disappears
- Commit and Sync run at once, like their buttons in the sidebar. The palette closes, and the result is a toast
- Closed without a choice: the focus goes back to where it was. After a choice, whatever opens gets the focus and the palette must not take it back
- At 375px the palette is as wide as the screen minus its margins, rows are at least 44px high on touch, and the list scrolls inside it

## Open Questions

Defaults stand unless changed at load:

- Does the shortcut work while a dialog or the item drawer is open? Default: no, it does nothing there, because two dialogs would fight for the focus and a form could lose its text. Escape closes the drawer first
- Which group comes first while typing? Default: the order above, with Items last. Actions, collections and pages match at once in the browser; items come from the server a moment later. Above the others they would move the marked row just before Enter
- Ctrl+K on a Mac? Default: no, only Cmd+K. On a Mac, Ctrl+K deletes to the end of the line in every text field, and in our code editor
- A way to open it on a phone? Default: none. The search box and the sidebar already do all of this there

## Out of Scope

- An action for each type (New Snippet), or on the marked item (copy, pin, delete)
- Resolving conflicts from the palette: the sidebar shows them
- Recent items or past searches in the empty palette
- The focus that stays behind the drawer after **Open** in the "Created" toast: phase 29

## Notes

- Decided on 2026-12-15, before writing: `cmdk` instead of extending the list from 23b, and a Go to group with the pages
- Depends on: 23b
- `cmdk` 1.1.1, checked in its source on 2026-12-15:
  - Its Ctrl+K moves the mark up, and Ctrl+N, J and P move it too. Turn that off with `vimBindings={false}`, or the shortcut can't close the palette cleanly
  - Filtering is ours and the server's, so `shouldFilter={false}`
  - When rows arrive later it keeps the mark where it was. Control `value` ourselves
  - Each row needs a unique `value`: the group and the id, such as `item:<id>`. Two items can have the same title
- shadcn's `command.tsx`: add only this file, by hand. It imports `cn` from a package of that name and needs `input-group`; use our `src/lib/utils.ts` and keep `dialog.tsx` as it is. Its title sits outside `DialogContent`, so it is on every page even when closed: put it inside
- Deviations recorded during implementation:
  - The palette closes without fading out, and the chosen action runs only then. While it faded, the focus after a page or an item depended on how fast the server answered
  - After going to a page, the focus is on the page itself, not back where it was: the old element is often gone
  - Commit shows the Git state while it can run too (`1 uncommitted`). A greyed-out Sync says "No remote" when there are changes to commit, as `git.summary` is about the changes then
  - One letter that matches nothing gives "Type at least 2 characters to search items", because the items were not searched. "Searching…" replaces "Nothing matches" while the answer is for an older query
  - Collections whose name starts with the query come first, or `Go` could be lost behind five names like `Algo`. A type is found by its plural too (`notes`)
  - The shortcut also does nothing while a menu or a select is open, and the browser never gets it: Chrome would go to its own search
  - `cmdk` marks the first row again after every letter, and doesn't tell a screen reader about a mark we set. `CommandInput` holds our own input and `usePaletteMark` does both: `context/docs/code-notes.md` § Command palette
  - Enter waits while the items on screen belong to older text, then opens the first match, or the row the user moved to. Found in review: typing on and pressing Enter at once opened the wrong item. The header search from 23b had the same bug, so `useItemSearch` fixes both
  - Added files: `usePaletteDialog`, `usePaletteMark`, `useCommandPalette` and `useShortcutLabel` in `src/hooks/`, and `messages.ts` with tests. `MarkedText` moved up to `dashboard/`, as two features use it
- Constraints:
  - No vault, filesystem or Git code in the browser: pages, collections and Git state are already in `DashboardShell` as props. `src/lib/client-boundary.test.ts` passes; if its Sync chain changes, update the expected chain only
  - The server doesn't know the system, so the shortcut's name shows only after loading, or React reports a mismatch
  - Read `context/docs/code-notes.md` § Address and scroll before using `pushItem`
  - One component per file
- Verification:
  - `npm test`: entries by name, Turkish letters, at most 5 collections, an empty query; the shortcut on both systems, and with Shift, Alt or a held key refused
  - A throwaway vault with more than 100 notes on port 3100, `git init` in it and a local bare repository as its remote, because Commit and Sync write. Read the commit and the remote back with `git log`
  - Every action, a page, a collection with an odd id, and an item that isn't on the page, from the dashboard, a type page, All Collections and Settings
  - Keyboard only; the focus after Escape, after New Item closes and after the drawer closes
  - Type fast on a slow network, and press Enter before the items arrive: the marked row runs, not one that has just moved there
  - Stop the server: the search error shows, and Commit and Sync give a message
  - The header search from 23b still works on every page, as `goToItem` replaces its prop
  - The shortcut in the code editor and with a form open: nothing is lost
  - 375px with touch, 1280px, light mode, and the console on a dev server
  - `npm run check` passes

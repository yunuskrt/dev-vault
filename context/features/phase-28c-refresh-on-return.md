# Phase 28c — Fresh State on Return

## Status

Not Started

## Goals

Someone edits a file or commits in another program and comes back to DevVault. The page shows the vault as it is now. Today the Git status and the lists stay old until the next navigation.

- `src/hooks/useRefreshOnReturn.ts`, used once, in `DashboardShell.tsx`: when the window gets the focus or the tab becomes visible, it runs `router.refresh()`. That covers the Git panel, the counts, the lists and an open item
- **It waits its turn.** It does nothing when:
  - the last refresh was under 2 seconds ago, as focus and visibility often come together
  - a commit, a sync or a save is running. That ends with a refresh of its own
  - something typed isn't saved yet (see Notes)
  - the server isn't there (`isServerReachable`, 28b). Without a toast, as the user didn't ask for anything
- **Nothing moves:** the scroll position, the focus, the open drawer, the chosen view and the text in the search stay. No spinner and no message
- `src/lib/unsaved-input.ts`: knows whether any form has unsaved text. `useLeaveWarning` already knows this for the three forms, so it reports there
- Tests: when a refresh is allowed, as a plain function (time, a running action, unsaved text), and counting forms in `unsaved-input.ts`

## Open Questions

Defaults stand unless changed at load:

- Refresh on a timer too, for a window that stays visible beside the editor? Default: no. One click into DevVault refreshes it, and a timer would read the whole vault again and again

## Out of Scope

- A file watcher: deferred in `context/todo.md`
- Asking the remote for new commits. A refresh only reads this computer; **Sync** asks the remote
- A button to refresh by hand: the browser has one

## Notes

- Depends on: 28b, for `isServerReachable`
- **Why not with unsaved text:** when the vault can't be found, the layout gives the whole app to the setup screen, and an open form would be gone with its text. Without a refresh the user can still copy it
- `router.refresh()` with the server stopped opens the browser's error page, the same way a link does (28b), so the question comes first
- Cost, measured on 2026-12-16 on a build: a page takes about 0.12 s on the server with 20 items and 0.36 s with 2,000
- An edit made elsewhere is already safe: a save is refused when the file changed. This only makes the user see it sooner
- Constraints:
  - The first refresh after the drawer opened scrolls the page to the top, and `useKeepScroll` undoes it: `context/docs/code-notes.md` § Address and scroll. Check it for this refresh too
  - An AI answer stays unless the item's text changed (`aiTextKey`)
  - Choosing a file in the browser's own window also ends with a focus event
- Verification:
  - **A throwaway Git vault** on port 3100: the checks edit files and commit
  - Edit a file in the terminal, then come back: the status says uncommitted. Commit there, come back: it's clean. A new file shows in its list, and a deleted one is gone
  - With the drawer open and the page scrolled: the new text shows, and nothing moves
  - With text typed in New Item, in Edit and in the collection form: no refresh, and the text stays, also with the vault folder renamed
  - Server stopped: coming back keeps the page
  - Coming back during a slow commit and a slow sync: one result, no error
  - Switching windows quickly ten times: one refresh, not ten
  - 375px and 1280px, no console errors
  - `npm run check` passes

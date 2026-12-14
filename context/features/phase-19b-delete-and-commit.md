# Phase 19b — Delete and Commit

## Status

Not Started

## Goals

What a delete would lose, on the server:

- `getItemGitState(id)` in `src/lib/vault/`: `saved`, `changed`, `new` or `unknown`. See § Contract. For an image or a file it checks both files and returns the worse answer
- `checkItemGitState` in `src/actions/vault.ts`: the action that the dialog calls. It only reads, so it must not refresh the page as the other actions do

Delete:

- Add shadcn `alert-dialog` to `src/components/ui/`. It needs no new package
- `item-drawer/DeleteButton.tsx`: a red button on the right of the action bar, and its dialog. The dialog asks for the Git state when it opens, not earlier, so an edit made in another program counts
- The dialog names the item and says what happens to it. See § States
- After a delete the drawer closes and a toast says `Deleted "Title"`. The drawer must never show "This item isn't in your vault" on the way. If the delete fails, the dialog stays open and shows the reason

Commit, from the drawer:

- `item-drawer/CommitFooter.tsx`: a full-width **Commit changes** button at the bottom of the drawer, with the number of changes from the sidebar, for example "3 uncommitted". It shows only when the sidebar offers Commit too
- It commits every change in the vault, not only this item, so the text under the button says that
- `src/hooks/useCommit.ts`: the commit, its pending state and its toasts, taken out of `CommitButton`. Both buttons use it
- `DashboardShell` already has the Git state for the sidebar. It passes the state to the drawer through a React context, so the four pages don't each read it

Tests: `getItemGitState` in real repositories, one test for each row of § Contract.

## Contract

| State | When | What a delete loses |
| --- | --- | --- |
| `saved` | Committed, with no changes since | Nothing. It is in the Git history |
| `changed` | Committed before, and changed, staged or renamed since | The changes since the last commit |
| `new` | In no commit: a new item, or a file that `.gitignore` hides | Everything |
| `unknown` | No repository, no Git, or Git failed | Perhaps everything |

`git status` alone isn't enough: an ignored file isn't in it, so it would count as `saved`. Check that a commit has the path with `log({ path, limit: 1 })`. A renamed file has no commit under its new path, so look in `status.renamed` first.

## States

| Part | Text |
| --- | --- |
| Checking | Delete is disabled until the answer is there. No flash of other text |
| `saved` | "You can still find it in your vault's Git history." |
| `changed` | "Its latest changes aren't committed and will be lost. The last committed version stays in Git." |
| `new` | "It was never committed, so you can't get it back." |
| `unknown` | "DevVault can't tell if it's in Git, so you may not get it back." |
| Image or file | Also: "This deletes `diagram.png` too." |
| Deleting | "Deleting…", and both buttons are disabled |
| Committing | "Committing…" with a spinner, as in the sidebar |

- Escape, Cancel or a failed check never deletes. If the check fails, show the `unknown` text
- Escape closes only the dialog. The focus goes back to the Delete button, and the drawer stays open
- After a delete the card is gone, so the focus goes to the main area
- 375px: Delete shows only its icon, with a label for screen readers. The footer stays visible while the content scrolls

## Open Questions

Defaults stand unless changed at load:

- Commit only this item, or everything? Default: everything, the same as the sidebar. Two buttons with the same name must do the same thing
- Hide the footer when there is nothing to commit, or show it disabled? Default: hide it, so the content gets the space
- An Undo in the toast after a delete? Default: no. `new` items would need a copy kept somewhere, and phase 35 restores old versions

## Out of Scope

- Deleting a collection: phase 22. It can use the same dialog
- Bringing a deleted item back: phase 35
- Sync from the drawer: the sidebar has it
- A commit message typed by the user: the CLI may offer it later

## Notes

- Depends on: 19a, for the action bar, the kept scroll position and the focus after closing
- Already there: `deleteItem` and `commitChanges` in `src/actions/vault.ts`. `deleteItem` removes an image or file together with its `.md`, and refuses a conflicted item
- Checked on 2026-12-14: `git rm` runs with force here, so a delete never asks about uncommitted edits. Nothing warns the user except this dialog
- Seen in a test on 2026-12-14: when the drawer closes after the delete, "This item isn't in your vault" flashes, because the refreshed page arrives first. Keep showing the deleted item until the drawer is closed
- A delete is a change too, so it waits for a commit like any other. The sidebar shows it
- Constraints:
  - No Git code in the browser. The dialog gets one of the four words, not a path or Git's text
  - The dialog sits on top of the drawer, so check that clicks, Escape and the focus go to the right one
- Verification:
  - **This phase deletes and commits: use a throwaway vault with `git init`**, never the user's own
  - Delete an item in each of the four states and compare the text with `git log` and `git status`. For `new`, also use a file hidden by `.gitignore`. For `unknown`, use a vault without Git
  - Edit a file in another program while the drawer is open, then press Delete: the text says `changed`
  - Delete an image: both files are gone from the disk
  - Commit from the drawer: read `git log`, and check that the sidebar count and the footer both go away
  - Make a delete and a commit fail, with a held `.git/index.lock`: the reason shows, and the item is still there
  - Keyboard only: open, cancel, then delete. 1280px and 375px, no console errors. `npm run check` passes

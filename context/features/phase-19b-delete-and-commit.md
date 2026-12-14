# Phase 19b — Delete and Commit

## Status

Completed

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

The drawer while something is running:

- The drawer opens, closes and changes its item at once, also while a save, a commit or a sync is running. Today it waits until that has finished. Back, Forward, the kept scroll position and the focus after closing still work as in 19a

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

Answered at load on 2026-12-14:

- Commit only this item, or everything? **Everything**, the same as the sidebar. Two buttons with the same name must do the same thing
- Hide the footer when there is nothing to commit, or show it disabled? **Hide it** (default), so the content gets the space
- An Undo in the toast after a delete? **No** (default). `new` items would need a copy kept somewhere, and phase 35 restores old versions
- Fix the drawer that can't close while a save is running? **Yes, here**. It was found in 19a and wasn't in this spec before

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
- Why the drawer waits: React holds back every later transition while an action runs, and `useSearchParams` changes in one (`context/docs/code-notes.md` § Address and scroll). Measured in 19a with a save slowed to 2 seconds. Commit and Sync also run in a transition, so they should do the same, but that isn't measured yet
  - Idea to try first: read `?item=` from `window.location` with `useSyncExternalStore`, whose updates aren't transitions. Update the note in `code-notes.md` with the result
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
  - Slow down a save, a commit and a sync to 2 seconds each: the drawer opens, closes and changes its item at once, and one Back press still leaves the page
  - Keyboard only: open, cancel, then delete. 1280px and 375px, no console errors. `npm run check` passes
- **Deviations recorded during implementation**:
  - The check asks if the latest commit has the file and if it differs since then (`GitService.isInLastCommit` and `hasChanges`), not if the log has the path. The log also finds a deleted item that had the same name, so a new item looked as if Git had a version of it
  - A rename counts only when the old file has the same `id`. Git guesses renames from similar text, so a new note made from a template looked like a renamed old one
  - A file that Git used to have and now ignores is `new`. The text then warns too much, but its edits are in no commit
  - An image or file that is gone from the disk isn't checked, as there is nothing left to lose
  - `isCommitting` is in the React context too, so both Commit buttons are busy at the same time. The drawer can now close during a commit, and a second click would only have failed
  - A commit that can't reach DevVault shows a toast. Before, the error wasn't caught. The text is shared in `src/lib/messages.ts`
  - "Checking Git…" fades in after half a second, so a slow answer isn't an empty dialog and a fast one shows no extra text
  - `alert-dialog.tsx` was copied from the shadcn registry by hand. `shadcn add` wanted to overwrite `button.tsx` and to add the package `cn`; we use our own `cn`
  - Found in the review: the drawer waits until the page on screen matches the address. Back during a sync showed "This item isn't in your vault" over the old page
  - Found in the review: a delete that fails after Back has closed the dialog shows its reason in a toast
  - Known and left: a toast covers the Commit button for a few seconds, as both are at the bottom right

# Phase 30b — E2E Sync and Conflicts

## Status

Completed

## Goals

Two computers share one vault, in a real browser and with real Git. Two older bugs in the conflict dialog are fixed, and the new tests prove it.

- **Complete merge goes on to the next conflict.** A sync replays the user's commits one by one, and more than one can conflict. Today, when the next one does:
  - `git rebase --continue` fails, so `continueOperation` (`src/lib/git/simple-git-service.ts`) throws, and the user sees "Git reported an error. Run `git status`…"
  - The action failed, so the page isn't refreshed, and the dialog keeps an empty list until a reload

  It becomes a normal result (§ Contract). The dialog stays open, shows the new files and says that there are more
- **Open keeps the focus.** In `ConflictRow.tsx` the button is disabled while it works, so it loses the focus and the keyboard user loses their place. The focus stays on the button. `VaultIssuesDialog.tsx` disables its button the same way: check it, and fix it the same way
- **`e2e/fixtures.ts`** gains a bare repository as the remote and a second clone as "the other computer"
- **Sync flows,** each checked with `git log` on both sides:
  - Push, pull, both at once, and nothing to do
  - No remote: the message says how to add one
- **Conflict flows,** each read back from disk and pushed with a last Sync:
  - **Keep mine** and **Keep theirs**, then **Complete merge**
  - Two commits that conflict one after the other: the first bug
  - **Abort**: the vault is as before the sync
  - An uncommitted edit that conflicts: no Abort button, and the edit isn't lost
  - With the keyboard only: the dialog, a choice, **Open** on a file that is refused, **Complete merge**
- **A rejected login:** a small local server answers every Git request with 401. Sync says "Could not authenticate with the remote", for no login and for a wrong one, and the message holds no part of the login
- Unit tests for the new result in `conflicts.test.ts` and `vault.test.ts`

## Contract

```ts
export type ContinueOutcome =
  | { kind: 'continued'; operation: GitOperation }
  // The next commit conflicts too, and the operation is still paused
  | { kind: 'conflict'; operation: GitOperation }
  | { kind: 'nothing-to-continue' }
```

`conflict` is returned only when Git stopped and files are in conflict again. Any other failure is still an error.

## Open Questions

Answered at load on 2026-12-16, with its default:

- What does the user see when more conflicts follow? The dialog stays open with the new list, and a short toast says "More files are in conflict", because the list alone looks as if the first choice was lost

## Out of Scope

- A merge editor: deferred in `context/todo.md`
- SSH logins: the messages are covered in `errors.test.ts`, and a test would need an SSH server
- Files that Open in editor refuses: covered in `open-external.test.ts`. No test opens a file for real, as that starts a program on the user's computer

## Notes

- Depends on: 30a
- Measured on 2026-12-16 with Git 2.54.0 against a local server that always answers 401, in about 30 ms each:
  - No login: "could not read Username for …: terminal prompts disabled"
  - A wrong login in the address: "Authentication failed for …"
- Constraints:
  - `context/docs/git-vault-notes.md` § Conflict sides: during a rebase "mine" is stage 3. Check the text on disk, never the label
  - Two notes that both conflict in one commit come in one list. For the first bug they must be in two commits
  - An empty `credential.helper` (30a) keeps the wrong login away from the macOS keychain
- **Deviations recorded during implementation:**
  - `conflict` also covers an uncommitted edit that conflicts when Git puts it back at the end. Git exits 0 there, so today's code said "Merge completed" with a file still in conflict. Nothing is paused in that case, so the comment in § Contract became "The next commit, or the uncommitted edit that comes back last"
  - A third bug, in the same lines: a file edited after the choice makes `git rebase --continue` refuse, but only on stdout, which `simple-git` takes for success. The app said "Merge completed" while the rebase was still paused. It is now an error that names `git add` (`context/docs/git-vault-notes.md` § Reading errors)
  - Found in review: a `git revert` or cherry-pick from a terminal can have nothing left to commit after Keep mine. The error then names `git revert --skip`, as `git add` wouldn't help
  - Both dialogs share a new hook, `src/hooks/useOpenInEditor.ts`. It ignores a second click instead of disabling the button
  - No remote: the app doesn't offer Sync then, so the test removes the remote while the page is open
  - A refused file: the keyboard test uses a script, and the test for `VaultIssuesDialog` deletes the file before the click. So no program starts
  - The tests also drop `SSH_ASKPASS`, or Git could open a login window on Linux
- Verification, only on the temp vaults of the tests:
  - `npm run test:e2e` and `npm run check` pass
  - The tests for both bugs fail on the code of today
  - In the browser on port 3100: the two-step conflict at 375px and 1280px, no console errors

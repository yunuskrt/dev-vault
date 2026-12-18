# Change or Remove a Remote

## Status

Completed

## Goals

A vault's remote can be changed or removed in the app, without the terminal. The README says how to add, change and remove one. Goes out as 0.2.0.

- **Change and Remove in Settings** (`src/components/settings/VaultSettingsSection.tsx`, parts in `vault-settings-section/`): two buttons in the **Remote** row, next to the address
- **Change the remote** (`changeVaultRemote({ address })` in `src/actions/setup.ts`, over a helper in `src/lib/git/setup.ts`):
  - Asks the server first, as **Add remote** does. If the address fails, the old one stays
  - Accepts an empty repository, or one that shares history with this vault, such as a repository that was moved or renamed. Refuses any other
  - Both fetch and push go to the new address, and the sidebar shows the state of the new one at once, never "Synced" from the old one
  - The dialog is the one of **Add remote**, with its states: checking, refused under the field, done with a toast
- **Remove the remote** (`removeVaultRemote()`): a dialog asks first. It says that every item and its history stay on this computer, that the repository on the Git host isn't deleted, and that Sync is off until a remote is added. The sidebar then says **Local only**
- **Add remote accepts the same vault too,** here and in `devvault init --remote`. Otherwise a remote that was removed can't be added again
- **All three act on the remote that Sync uses,** and Settings shows that one: the one the branch follows, then `origin`, then the first. Today Settings looks for `origin` first
- **Refused while a rebase or merge is paused,** with the message that Sync gives. Never at the same time as a Sync or a commit: they share the write queue
- **Words that send people to the terminal** name the app instead: the "No remote configured" toast (`src/hooks/useSync.ts`)
- **README:** a part on syncing with a Git host: where **Add remote** is (sidebar and Settings), changing and removing, and what to do after a repository was deleted, renamed or moved. The row for "That repository already has commits" matches the new rule, and "Could not reach the remote" gets one
- **Tests** on real repositories, with `npm run break` for the rules that guard data: another project is refused, a failed change keeps the old address, push follows the new address, remove keeps every commit and uncommitted edit, nothing happens during a paused rebase, a login never reaches a message
- **End-to-end** in `e2e/remote.spec.ts`: change to a moved repository and Sync; remove, then add the same one again
- **Release 0.2.0,** as in `context/docs/release-manual-testing.md`, Parts 4 to 7: the version, the changelog, the publish by the user, the tag and a GitHub release

## Open Questions

Defaults stand unless changed at load:

- **Are Change and Remove in the sidebar too?** Default: no, Settings only. They are rare, and the sidebar has little room. **Add remote** stays in both
- **Does Change say what happens to the old repository?** Default: yes, one line in the dialog: it isn't deleted, and it no longer gets your changes
- **Does the CLI get commands for this?** Default: no. `git remote` does it in a terminal

## Out of Scope

- Several remotes for one vault, or choosing between them
- Creating, renaming or deleting a repository on the Git host
- Switching between vaults: phase 36

## Notes

- Decided at load on 2026-12-17: only an empty repository or the same vault is accepted; it is released on its own as 0.2.0
- Depends on: 41b, for `AddRemoteDialog`, and the Sync fix in 0.1.1, for `--prune` and the remote that the branch follows
- Measured on 2026-12-17 with Git 2.54, in throwaway repositories:
  - After `git remote set-url`, `git status` still compares with the old repository until the next `git fetch --prune`
  - `set-url` leaves a separate push address (`remote.origin.pushurl`) alone, so pushes would still go to the old repository
  - A repository that is ahead of us has commits we don't know, so `ls-remote` alone can't tell that it is the same vault. Fetching its branch by address, without a remote, and `git merge-base` can: it found the shared commit, and exited with 1 for another project. No branch was made
  - `git remote remove` keeps commits, branches and uncommitted edits. It also runs during a paused rebase, so DevVault has to refuse that itself
- Constraints:
  - Addresses can hold a login: show and log them only through `redactCredentials`
  - No vault, filesystem or Git code in the browser; no client component gets a path
  - Findings go in `context/docs/git-vault-notes.md`
  - The 29a touch sizes and the 29b focus rules: after Change the focus goes back to its button, after Remove to the Vault heading
- Verification:
  - On a throwaway vault on port 3100, with `DEVVAULT_HOME` in a temp folder and local bare repositories. Never the user's vault
  - Change to an empty, a moved, another project's and an unreachable repository; remove, then add again; each followed by Sync
  - 375px with touch, 1280px, light mode, keyboard only, no console errors
  - `npm run verify`, `npm run test:package`, green CI, then the install from npm
- Deviations recorded during implementation:
  - Added: Sync makes a branch follow the remote's branch of the same name if it follows none. Without it, a remote that was added back said "Already up to date" while it was behind. 0.1.1 has this bug for a remote added with Git
  - Added: both dialogs warn when commits from the remote aren't in the vault yet, as Change and Remove drop the only copy on this computer
  - The history check compares first commits in a throwaway repository, not `git merge-base` in the vault: a wrong address must not download another project into it
  - `AddRemoteDialog` is now a thin part over the new `RemoteDialog`, which Change uses too
  - The message for a repository that isn't empty now says that its commits aren't from this vault, and the one for an existing remote points to Change in Settings
  - Added: a host that answers "not found" over HTTPS gives "Could not reach the remote". It gave a general Git error, also in Sync
  - The code is in `src/lib/git/remote.ts` and `remote-in-use.ts`, not in `setup.ts`, to keep each file small
  - Added after the review: the check uses the vault's own connection settings (`connection-config.ts`), and works with `safe.bareRepository` and in a shallow clone. Remove names the other remote if there is one
- Released on 2026-12-17 as 0.2.0, from `14e34b8`:
  - CI was green on Ubuntu, Windows and macOS for that commit
  - Installed from npm in a temp folder: `init --remote` and `sync` worked, the same vault was accepted again after its remote was removed, and another project was refused. In the app, Change, Remove and Add remote worked, with no console errors
  - The tag `v0.2.0` and the GitHub release are out
  - Not tried: a real GitHub repository, SSH to a real server, and the npm package on Windows or Linux. Local bare repositories and a stand-in SSH command were used instead

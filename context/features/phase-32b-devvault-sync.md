# Phase 32b — devvault sync

## Status

Completed

## Goals

`devvault sync` commits DevVault's changes, then pulls and pushes, as the Sync button does after Commit.

- **The command** in `src/cli/sync.ts`, added to `src/cli/program.ts`:
  - `devvault sync [-m, --message <text>]`
  - One line naming the vault first (`~` for the home folder, `toShownPath`)
  - Commits with `commitAll` (`src/lib/vault/mutations/commit.ts`): only DevVault's own files, with the usual message or the one given. Nothing to commit is not an error. The user's other files in the repository stay as they are
  - Then `GitService.sync()`, which fetches and compares first, as the Sync button does
  - One line per outcome:
    - committed: `✓ Committed 3 files.`
    - `up-to-date`: `✓ Already up to date.`
    - `pulled`, `pushed`, `synced`: how many commits each way
    - `conflict`: the files in conflict, and to resolve them in DevVault or with Git, then run `devvault sync` again; exit code 1
    - `no-remote`: that the vault has no remote, and to add one in Settings or with `git remote add origin <address>`; exit code 1, after any commit
  - Git errors give their own message and exit code 1: not a repository, a rebase or merge paused, Git busy (such as the app writing at the same moment), login failed, remote unreachable
  - A login in the remote's address is never printed
- **Unit tests** in `src/cli/sync.test.ts`, on real repositories in temp folders with a local bare repository as the remote, `DEVVAULT_HOME` and `DEVVAULT_PATH` set:
  - commits and pushes; pulls the other computer's commit; both at once; already up to date
  - `-m` sets the message; nothing to commit still syncs
  - a file outside DevVault's folders stays uncommitted
  - a conflict: exit code 1, the paths printed, nothing lost on either side
  - no remote: the commit is made, the advice printed, exit code 1
  - not a repository, and a paused rebase: their messages, nothing changed
- **End-to-end** in `e2e/cli.spec.ts`: a note saved in the app, then `devvault sync`, and the bare remote has the commit; the app's panel shows Synced after a reload

## Open Questions

Defaults stand unless changed at load:

- Exit code when the vault has no remote? Default: 1, after the commit, because a script that runs `devvault sync` should notice that nothing was synced

## Out of Scope

- `devvault start`: 32a
- Resolving conflicts in the terminal: the app's Conflicts dialog, or Git
- Syncing on a timer, or when the app saves

## Notes

- Depends on: 32a, only for the order of the commands in `program.ts` and the help
- Decided at `/todo spec` on 2026-12-16: `sync` commits DevVault's changes first, then pulls and pushes
- Answer at load on 2026-12-16: no remote gives exit code 1, after the commit (default kept)
- Constraints:
  - CLI commands stay thin: commit and sync come from `src/lib/`, the same code as the app's Commit and Sync
  - Handle Git conflicts explicitly and never overwrite the user's changes (`context/coding-standards.md` § Git and Data Storage)
  - Git runs with `GIT_TERMINAL_PROMPT=0`, so a login prompt can't hang the command
- **Deviations recorded during implementation:**
  - The vault line moved to `src/cli/vault-line.ts`, which `start` uses too, so both print it the same way
  - A paused rebase or merge is refused before the commit (`readGitOperation`), as a commit would land in the middle of it; the message names the paused operation and its abort command (`abortCommand` in `src/lib/git-panel.ts`, shared with the panel)
  - Nothing to commit prints no line; the sync line follows
  - Added: an empty `-m` is refused, as Git would fail on it with a vaguer message
  - Added: with no vault set up, the line names `devvault init`, as the app's own message expects its setup screen; the CLI names its commands as `init` does
  - The README and `CLAUDE.md` list `npm run devvault -- sync`
- Verification:
  - **Never on the user's vault:** `DEVVAULT_HOME=<temp>/home` and `DEVVAULT_PATH=<temp>/vault` on every run, a seeded throwaway vault with a local bare repository as its remote, and a Git config with an empty `[credential] helper =`
  - Run `npm run devvault -- sync` with changes, without, with no remote and with a conflict made from a second clone; read `git log` of both sides
  - `npm run break` for the rules about lost data: nothing left out of the commit that DevVault owns, nothing outside its folders committed, nothing overwritten on a conflict
  - `npm run verify` passes

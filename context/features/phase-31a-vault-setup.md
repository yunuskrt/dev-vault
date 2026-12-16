# Phase 31a — Vault Setup

## Status

Completed

## Goals

The code that creates, connects or clones a vault, and remembers where it is. It asks nothing and prints nothing, so `devvault init` (31b) and the setup screen (phase 41) can both use it.

- **`src/lib/vault/settings.ts`: this computer's settings,** in `~/.devvault/settings.json`:
  - One value for now, `vaultPath`, an absolute path. Checked with Zod, and a broken file gives a clear error
  - `readSettings()` and `saveVaultPath(path)`. Saving keeps keys it doesn't know, and writes to a temp file first, so a crash can't leave half a file
  - The variable `DEVVAULT_HOME` moves the folder. Tests need it (§ Notes)
- **`resolveVaultPath()` (`src/lib/vault/config.ts`) also reads the settings.** `DEVVAULT_PATH` wins, then `vaultPath`, then the setup screen. It is read on every request, so **Try again** works after a setup without a restart
  - The error for a missing folder names the right place to fix it: `.env.local`, or the setup
  - The part that expands `~/` becomes a helper that the setup uses too
- **`src/lib/git/setup.ts`:** start a repository, clone, add a remote, read which refs a remote has, and find the top folder of the repository around a path. Errors go through `toGitError`, and no address is shown or logged with its login
- **`src/lib/vault/setup.ts`:** the functions in § Contract, with the rules in § Rules
- **The setup screen** (`VaultSetup.tsx`) names both ways: `DEVVAULT_PATH`, and from 31b the command
- `npm run seed` still works only with `DEVVAULT_PATH`. Otherwise `npm run seed -- --force` would overwrite the remembered vault
- `context/docs/git-vault-architecture.md` § 4.2 and § 9 say where the path is saved
- **Unit tests** with real repositories in temp folders and a local bare repository as the remote: every row of § Rules, and every outcome of § Contract

## Rules

What the setup does with the folder it is given:

| The folder | What happens |
| --- | --- |
| Doesn't exist, or is empty | **Create:** make it, start Git on `main`, write `.devvault/config.json` and `.gitignore`, and commit these two |
| A repository with no content yet: only hidden files, a README or a license | **Create,** in the repository and on the branch that are there. An existing `.gitignore` stays as it is |
| Already a vault: it has `.devvault/config.json`, or a folder such as `notes/` with a Markdown item | **Connect:** nothing in it is written. Without Git, the caller is told and can start it; the items stay uncommitted |
| Has other files | **Refuse.** The vault's `.gitignore` hides everything else, so it must never land in a code project |
| Inside a bigger repository, without a `.git` of its own | **Refuse,** and say why. Chosen by the user on 2026-12-16 |
| A file, or a folder that can't be written | **Refuse** |

Nothing is deleted or overwritten in any case. The path is saved last, so a setup that fails leaves the old vault in use.

## Contract

```ts
export type FolderState =
  | { kind: 'new'; isRepository: boolean }
  | { kind: 'vault'; isRepository: boolean }
  | { kind: 'other-files' }
  | { kind: 'inside-repository' }
  | { kind: 'not-a-folder' }

export const inspectFolder: (folder: string) => Promise<FolderState>

// Git is installed, and has a name and an email for the first commit
export const checkGit: (folder: string) => Promise<
  { ok: true } | { ok: false; code: 'GIT_NOT_INSTALLED' | 'IDENTITY_UNSET' }
>

export const createVault: (folder: string) => Promise<void>
export const connectVault: (
  folder: string,
  options?: { startGit?: boolean },
) => Promise<void>
// Into a missing or empty folder, then creates or connects what came
export const cloneVault: (
  address: string,
  folder: string,
) => Promise<{ kind: 'connected' | 'created' }>
// Refuses a second `origin`, and a remote that already has commits
export const addRemote: (folder: string, address: string) => Promise<void>
```

Failures throw a `VaultError` or a `GitError` with a message for the user. New codes get a message in the same place as the old ones.

## Open Questions

Loaded on 2026-12-16. All defaults stand:

- Where is the path saved? Default: `~/.devvault/settings.json`, the same on macOS, Windows and Linux. Not `config.json`, because a vault has a file of that name in its own `.devvault/`
- A new vault inside a bigger repository, such as a home folder that is in Git? Default: refuse it too. The message says that `git init` in the folder first makes it a repository of its own, which is accepted
- A remote that already has commits, for a new vault? Default: refuse, and say to clone it instead. Otherwise the first Sync fails with an error that explains nothing (§ Notes)
- A clone that turns out to be something else, such as a code project? Default: it stays on disk, the path isn't saved, and the message says both. DevVault deletes nothing by itself

## Out of Scope

- The command, its questions and its output: 31b
- A setup screen with buttons and fields: phase 41
- Vaults inside a bigger repository. One that is set by hand in `DEVVAULT_PATH` still can't commit
- Several vaults: phase 36

## Notes

- Depends on: none
- **Measured on 2026-12-16,** in temp folders with Git 2.54 and simple-git 4:
  - In a bigger repository, `status()` gives paths from its top, such as `vault/notes/n.md`. `isVaultManagedPath` knows none of them, so Commit finds nothing
  - A repository without any commit: Sync says "up to date" and pushes nothing. So a new vault needs its first commit
  - A remote with other commits: the first Sync fails with `GIT_FAILED`. `git ls-remote` shows it before: an empty remote gives no refs and exit code 0
  - `simple-git` stops a command that prints nothing for 20 seconds (`BLOCK_TIMEOUT_MS`). `git clone` prints no progress into a pipe, so a big vault or a slow login would be cut off. Use `--progress` and a longer limit for the clone
  - A clone that fails removes the folder it made, and leaves one that was there before
  - Git refuses `ext::` addresses by default. An address that starts with `-` has to be refused or come after `--`
- Constraints:
  - **Tests must never read or write the user's own `~/.devvault`.** Set `DEVVAULT_HOME` to a temp folder for all unit tests (a Vitest setup file) and in `e2e/support/environment.ts`. Several tests expect "no vault is set" and would break on a computer that has one
  - The new files start with `import 'server-only'` and join `SERVER_ONLY_ROOTS` in `client-boundary.test.ts`
  - Compare real paths, as `/tmp` is a link on macOS
  - The first commit stages only the files that the setup wrote
- **Deviations recorded during implementation:**
  - A bug in Sync, found by the new tests and fixed here: a clone of an empty repository follows `origin/main` before that branch exists, so Sync said "up to date" and never pushed. `status()` now counts such a branch as never pushed (`git-vault-notes.md` § Sync counts)
  - `checkGit` takes the folder, as a repository can have a name and email of its own
  - The repository around a folder is found by looking for `.git` on disk. Git's own answer comes in the user's language
  - Two more refusals: a `.gitignore` that hides a folder the vault needs, as its items would never be saved, and a vault whose config is broken, as the app couldn't open it
  - Broken settings stop a setup before it writes anything
  - `vaultPath` may start with `~`, as our messages ask the user to correct it by hand. The setup itself always saves a full path
  - After a clone whose remote names a branch it doesn't have, the setup checks out `main`, `master` or the first branch. Otherwise the vault looks empty and gets a second history
  - "Host key verification failed" and "repository … does not exist" got their own messages. Both are likely on a new computer
  - The setup screen is unchanged: it already names `DEVVAULT_PATH`, and the command comes in 31b
  - After the review, a setup whose first commit failed can be run again: such a folder counts as `new`, and `createVault` finishes it. Before, it said "a vault already"
  - A folder without Git that holds only hidden files, a README or a license counts as `new` too, not only a repository
  - When a `.gitignore` that was there causes a refusal, the `.git` folder that was just made stays. Git can only check the file inside a repository, and the setup deletes nothing
  - Every other file error, such as a path that is too long, is a refusal without the path. An error after a clone says that the clone is still there
- Verification, only in temp folders, with `DEVVAULT_HOME` in one too:
  - `npm test` covers the rules. Break each rule once and see its test fail
  - In the browser on port 3100, started with an empty `DEVVAULT_PATH`: the setup screen shows, and once the settings name a vault, **Try again** opens it. The same with a folder that is gone
  - `npm run test:e2e` and `npm run check` pass, and `~/devvault` is unchanged

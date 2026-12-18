# Phase 36a — Vault List and CLI

## Status

Completed

## Goals

DevVault remembers every vault set up on this computer, one of them is open, and the terminal can list them, switch and forget one.

- **The list** in `~/.devvault/settings.json` (`src/lib/vault/settings.ts`): `vaults: [{ path }]` next to `vaultPath`, which stays the open vault
  - A file with only `vaultPath`, written by 0.3.0 or older, reads as a list of that one vault. An older DevVault still reads `vaultPath`, so going back a version keeps working
  - The open vault is always in the list. A path is never listed twice
- **Vault list service** (`src/lib/vault/vault-list.ts`):
  - `listVaults()`: each vault's path, its name (`name` in its `.devvault/config.json`, else the folder's name), whether it is open, and its state: ready, missing, or not a vault
  - `switchVault(target)`: makes a listed vault the open one. It refuses one that is missing or not a vault, and one that isn't in the list
  - `forgetVault(target)`: takes a vault off the list. Its folder and files stay. It refuses the open vault: switch to another first
  - `target` is a name or a path. A name that two vaults share is refused, with both paths, so the user names the path
  - While `DEVVAULT_PATH` is set, switching and forgetting are refused with the message setup already gives (`VAULT_PATH_SET_BY_HAND`)
- **Setup adds to the list:** `createVault`, `connectVault` and `cloneVault` in `src/lib/vault/setup.ts` add the vault and open it. The vault that was open stays listed
- **A waiting auto-commit commits in its own vault:** `commitBatch` in `src/lib/vault/mutations/auto-commit.ts` commits in the root it was scheduled for. Today `commitAll` looks the vault up again when the timer fires, so after a switch it would commit in the new vault
- **`devvault mcp` keeps its vault:** it uses the vault that was open when it found one, until the AI tool starts it again. A switch in the app or the terminal never moves it. Its stderr line says which vault it uses
- **CLI** (`src/cli/vaults.ts`, registered in `src/cli/program.ts`):
  - `devvault vaults`: the list, with the open vault marked and a missing one flagged
  - `devvault use <vault>`: switches, then says which vault is open and that a running app follows on its next page
  - `devvault forget <vault>`: takes one off the list and says its files are kept
  - `devvault init` adds instead of replacing: its question becomes "DevVault has the vault in X open. Open this one instead? X stays in your list."
- **Tests:** unit tests for the list, the old settings file, the refusals, auto-commit after a switch, and `mcp` keeping its vault. One end-to-end test in `e2e/cli.spec.ts`: two vaults, `devvault use` switches, and the app shows the other vault's items

## Open Questions

Defaults stand unless changed at load:

- **Are the commands `vaults`, `use` and `forget`?** Default: yes. They are short, and `forget` can't be read as deleting files, as `remove` could
- **Does a vault get a name of its own in the list?** Default: no. The name is the vault's `name` in its config, so it is the same on every computer
- **Does `devvault start` take a `--vault` option?** Default: no. One vault is open at a time; `devvault use` changes it

## Out of Scope

- The screens in the app: 36b
- README, changelog and release 0.4.0: 36c
- Two vaults open at once, or one app per vault
- Deleting a vault's folder: DevVault never does

## Notes

- Decided at /todo spec on 2026-12-18:
  - Add and switch in both the app and the CLI
  - `devvault mcp` keeps the vault it started with
  - The hand checks in Known gaps stay gaps: `/todo done` moves them to Deferred, and the README's "Not tested yet" keeps listing them
  - The phase ends with release 0.4.0
- Defaults taken at load on 2026-12-18: the three Open Questions stand as written
- Depends on: none. Builds on 31a (setup), 41a/41b (setup screen, Settings) and 40b (`devvault mcp`)
- Found while writing the spec: the app and `devvault sync` read the settings file on each request, so a switch from the terminal reaches a running app without a restart. The search index is keyed by the items' revisions, so it rebuilds for the other vault. The save queue is keyed by the vault's root
- Constraints:
  - Every test sets `DEVVAULT_HOME` to a temp folder and `DEVVAULT_PATH` to empty. Never `~/.devvault` or `~/devvault`
  - The settings file is still written by `replaceFile`, so a crash never leaves half a file
  - Each script that starts the CLI or a server has a time limit
- Verification: `npm run verify`; `npm run break` on the auto-commit root, the open vault never forgotten, and an unlisted path refused; by hand in a temp `DEVVAULT_HOME` with two throwaway vaults: `vaults`, `use`, `forget`, `init` and a running `devvault start --no-open` on port 3100 that follows `use`
- Deviations recorded during implementation:
  - Paths are listed as setup saves them, without extra normalising: on Windows, `path.resolve` would have turned `/a` into `C:\a`
  - The `DEVVAULT_PATH` check moved from `src/actions/setup.ts` to `assertNotSetByHand` in `src/lib/vault/config.ts`, shared with switching. Its message now says "to set up or switch vaults here"
  - A switch accepts what setup's "use a vault" accepts (`checkFolder(…, 'connect')`), so Git needs a name and email there too
  - Two new error codes: `VAULT_NOT_LISTED` and `VAULT_OPEN`
  - `devvault mcp` keeps its vault with `keepFirstVault` in `src/lib/vault/config.ts`. Without a vault at its start, it keeps the first one set up later. Its stderr line already named the vault, so it is unchanged
  - Added: `devvault sync` commits in the vault it named, too, if another is opened meanwhile
  - `devvault init`'s line after a change now says the old vault stays in the list and `devvault use` opens it again
  - The CLI tests are in a new `src/cli/vaults.test.ts`, beside `program.test.ts`
  - Found at review: folders are compared without letter case on Windows (`isSamePath` and `uniquePaths` in `src/lib/filesystem/paths.ts`), so a folder typed in another case finds its vault, and is never listed twice
  - Found at review, for 36b: a page still showing the vault that was open before could save a new item into the one opened from the terminal. Added to the 36b spec

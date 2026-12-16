# Phase 41a — Setup Screen

## Status

Completed

## Goals

The setup screen sets up the first vault itself, instead of naming a terminal command. It uses the same code as `devvault init` (`src/lib/vault/setup.ts`), so both refuse and accept the same folders with the same messages.

- **Server Actions** in `src/actions/setup.ts`, thin wrappers over `src/lib/vault/setup.ts` that return `ActionResult`:
  - `checkSetupFolder({ folder, use })`: the folder's state (`inspectFolder`) and whether `checkFolder` accepts it for that use, with the reason when it doesn't
  - `createVaultFromSetup({ folder, remote? })`: `createVault`, then `addRemote` when an address is given
  - `connectVaultFromSetup({ folder, startGit })`: `connectVault`
  - `cloneVaultFromSetup({ address, folder })`: `cloneVault`
  - Each validates its input with Zod, takes no vault path from settings, and revalidates the layout on success, so the app opens the new vault
  - Each refuses while `DEVVAULT_PATH` is set by hand (`isVaultPathSetByHand`), as the saved path would be ignored
- **The setup screen** (`src/components/vault/VaultSetup.tsx`, its parts in `src/components/vault/vault-setup/`):
  - Three choices, as in `devvault init`: **Create a new vault**, **Use a folder on this computer**, **Clone from a Git address**
  - A folder field, with `~/devvault` as the default and `~` allowed. Create also takes an optional Git address of an empty repository, to sync with
  - When Create is given a folder that is a vault already, it offers to use it as it is, as `devvault init` does
  - When Use is given a vault that isn't in Git, a checkbox starts Git in it, checked by default
  - Clone takes the address and an empty or new folder
  - States: idle; checking; working (buttons disabled, with what it is doing, such as "Cloning…"); refused (the reason under the field that caused it, focus moved there); done (the app opens the vault)
  - A clone that fails after it cloned keeps the message that the folder is still there
  - The terminal command stays as one line for those who prefer it
- **`DEVVAULT_PATH` set by hand and broken:** the screen shows the error and says to correct `.env.local` and restart DevVault. No forms, as a saved path would be ignored
- **Saved path broken** (a removed disk, a moved folder): the screen shows the error, **Try again**, and the three choices to set up another vault
- **Unit tests** in `src/actions/setup.test.ts`, on temp folders with `DEVVAULT_HOME` set to a temp folder and `DEVVAULT_PATH` empty: each action's success, a refused folder, a refused address, the refusal while `DEVVAULT_PATH` is set, and no absolute path of the app in a message
- **End-to-end** in `e2e/vault.spec.ts` or a new `e2e/setup.spec.ts`: create a vault from the screen and see the dashboard; clone from a local bare repository; a refused folder shows its reason. `e2e/cli.spec.ts` checks the terminal command on this screen; keep it passing

## Open Questions

Defaults stand unless changed at load:

- Does the folder field check as you type? Default: no, it checks on submit and on leaving the field, because each check reads the disk and can run Git
- Can a clone be cancelled? Default: no, because `cloneRepository` already stops at its time limit, and a half-cancelled clone leaves a folder behind

## Out of Scope

- Switching to another vault once one works: phase 36 (Multiple Vaults)
- Settings' vault section and adding a remote to a vault that works: 41b
- The `npm run devvault -- init` wording, which becomes `devvault init` with the package: phase 33

## Notes

- Depends on: none. `src/lib/vault/setup.ts` and `src/lib/vault/settings.ts` exist since 31a
- Decided at `/todo spec` on 2026-12-16: with `DEVVAULT_PATH` set by hand the UI shows where the vault comes from and offers no setup; switching vaults waits for phase 36
- Constraints:
  - The browser can't give a folder's full path, so the folder is typed, as in the terminal
  - No vault, filesystem or Git code in the browser: the parts call Server Actions only (`src/lib/client-boundary.test.ts`)
  - The setup code deletes and overwrites nothing, and saves the path last. The actions keep that order
  - Git runs with `GIT_TERMINAL_PROMPT=0`, so a login prompt can't hang a request
- **Deviations recorded during implementation:**
  - A fifth action, `addRemoteFromSetup`: when Create made the vault but its remote was refused, the screen stays and asks for another address, as `devvault init` does, or opens the vault without one. So `createVaultFromSetup` revalidates only when no remote failed
  - The folder must be a full path or start with `~`: a relative one would resolve against the folder DevVault runs from
  - The shared action helpers (`toFailure`, `readAction`, `action`, `revalidateVault`) moved from `src/actions/vault.ts` to `src/lib/server-action.ts`, and `ActionResult` to `src/types/actions.ts`, as a `'use server'` file may export only async functions. Three files import the type from there now. `readAction` and `action` take an optional `codeOf`, so setup refusals carry `FOLDER_REFUSED` or `ADDRESS_REFUSED` and land under their field
  - `isFolderError` and `isAddressError` moved from `src/cli/init.ts` to `src/lib/vault/setup.ts`, so the terminal and the screen sort refusals the same way; `FolderUse` is in `src/types/setup.ts` for the browser
  - A new error code, `VAULT_PATH_SET_BY_HAND`, for the actions' refusal while `DEVVAULT_PATH` is set
  - Buttons are `aria-disabled`, not `disabled`, while working: a disabled button loses the focus
  - Create offers a vault that is there inside the same form, with the Start Git switch when it isn't in Git: a second form would remount the folder field and lose the focus while typing
  - The setup screen no longer suggests adding `DEVVAULT_PATH` to `.env.local`: with it set, the screen offers no setup
  - The check on leaving the folder field is quiet: a refusal shows under the field but doesn't take the focus back, so Tab still moves on. A submit still moves the focus to the field
  - Input the schema refuses (an empty or relative folder, an empty address) also lands under its field: `readAction` hands the Zod error to `codeOf`
  - Start Git is a switch, not a checkbox, as on/off settings are elsewhere in the app
  - The tabs say Create, Use a folder and Clone, with the longer wording as a line under each, so they fit at 375px
  - The saved-path errors name the setup screen as well as `npm run devvault -- init`, and Try again is an outline button beside the setup's own
- Verification:
  - **Never on this computer without `DEVVAULT_HOME=<temp>/home` and `DEVVAULT_PATH=`** (empty), or the setup changes which vault the user's app opens. `~/.devvault` must not exist afterwards
  - Start the app on port 3100 with those two set; create a vault, use one, clone from a local bare repository, and try a refused folder of each kind
  - 375px with touch, 1280px, light mode, keyboard only, no console errors
  - `npm run verify` passes

# Phase 36b — Vault Switching in the App

## Status

Completed

## Goals

The app lists the vaults of this computer, opens another one, adds one and forgets one, without the terminal.

- **Server Actions** (`src/actions/setup.ts`): `listVaultsForSettings`, `switchToVault`, `forgetVaultFromList`, on 36a's service, each refused while `DEVVAULT_PATH` is set. After a switch, every page of the app is revalidated
- **Vaults in Settings** (`src/components/settings/VaultSettingsSection.tsx`, parts in `vault-settings-section/`):
  - A list under the open vault's rows: each vault's name and folder, the open one marked, and **Open** and **Forget** for the others
  - A missing vault or a folder that is no longer a vault says so, can't be opened, and can be forgotten
  - **Forget** asks first, in a dialog that says the folder and its files stay
  - **Add a vault** opens a dialog with the setup screen's three choices, create, use or clone, reusing the forms in `src/components/vault/vault-setup/`. The new vault opens; the one that was open stays listed
  - With one vault, the list shows it alone, with **Add a vault**
  - With `DEVVAULT_PATH` set, the list shows, without Open, Forget or Add, and the existing hint says why
- **After a switch:** the app goes to the dashboard, as an item or collection in the URL belongs to the other vault, and a toast says "Opened <name>". Uncommitted changes stay in the vault they were made in. A waiting auto-commit still commits there (36a)
- **A switch from the terminal:** a page that still shows the vault that was open before reloads before it saves, so a new item never lands in the vault opened meanwhile. Edits and deletes are already refused there by their revision, or find no item. Found at the review of 36a
- **Command palette** (`src/components/dashboard/CommandPalette.tsx`): "Open vault: <name>" for each other ready vault, and "Add a vault", which opens Settings with the dialog
- **The open vault's name** shows in the sidebar's header (`src/components/dashboard/dashboard-shell/`), so the user always sees which vault they are in. It links to the Vaults list in Settings
- **When the open vault is missing:** the setup screen (`src/components/vault/VaultSetup.tsx`) also lists the other ready vaults with **Open**, so a moved or unplugged vault doesn't mean starting over
- **States:** a switch in progress (buttons disabled, a spinner on the one pressed), a failed switch (toast with the reason, the list unchanged), a failed forget, and the vault removed from disk while Settings is open (the list reads it again on Open)
- **Layout:** at 375px each vault is a stacked row with 44px buttons; at 1280px name, folder and buttons sit on one line. Keyboard: the list, Open and Forget are reachable with Tab, and focus goes to the list's heading once a row is gone
- **End-to-end** (`e2e/vaults.spec.ts`): with two throwaway vaults and `DEVVAULT_PATH` empty, open the other one and see its items; open the first again; forget one and see its folder still there; add a third by creating it in the dialog; a missing vault can't be opened. The touch project checks the list at 375px

## Open Questions

Defaults stand unless changed at load:

- **Is there a vault picker in the sidebar?** Default: no, only the name, linking to Settings. The palette is the quick way; a picker in the sidebar would crowd it on a phone
- **Does a switch warn about uncommitted changes?** Default: no. They stay in their vault, safe, and show again when it is opened
- **Is the Vaults list its own Settings section?** Default: no, it sits in the Vault section, as both describe where the knowledge is kept

## Out of Scope

- The list, the CLI and auto-commit: 36a
- README, changelog and release 0.4.0: 36c
- Renaming a vault from the list: its name is in its config, shared by every computer
- Deleting a vault's folder

## Notes

- Defaults taken at load on 2026-12-19: the three Open Questions stand as written
- Depends on: 36a
- Constraints:
  - No vault, filesystem or Git code in the browser: the list comes from the server with paths already shown with `~`, as `toShownPath` does
  - Component template, one component per file, parts in `vault-settings-section/`
  - Tests set `DEVVAULT_HOME` to a temp folder and `DEVVAULT_PATH` to empty
- Verification: `npm run verify`; in the browser on throwaway vaults with a temp `DEVVAULT_HOME`, a build on port 3100: open, add, forget, the missing vault, the palette, the sidebar name; at 375px with touch, at 1280px, in light mode, with the keyboard only, and with the console free of errors
- Deviations recorded during implementation:
  - No `listVaultsForSettings` action: the layout and the Settings page read the list on the server, which keeps it current after every switch
  - The stale-page guard compares a short hash of the open vault's folder: `callAction` asks before every action, and an upload sends it as `vaultKey`, refused with 409
  - A stale page loads the dashboard in full; with text in a form the browser asks first, so the message says "Reload the page to see it" rather than that it shows the vault
  - Saving a new item and importing called their actions directly; both now go through `callAction`, or the guard missed them (found by the e2e test)
  - The sidebar shows the vault's name as its own link under the header; the "knowledge, versioned" line stays
  - `SetupChoices` takes a `heading` in place of `isAnother`, as the dialog needs its own
  - A vault with `.devvault/config.json` counts as ready without a full check, as the layout lists the vaults on every page
  - Shared `e2e/support/cli.ts` runs the CLI from source for the new tests
  - With `DEVVAULT_PATH` set, the app's list marks the vault it names as open; `devvault vaults` still marks the saved one, with its warning

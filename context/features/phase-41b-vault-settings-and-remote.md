# Phase 41b — Vault Settings and Remote

## Status

Completed

## Goals

Settings shows which vault is open and where that choice comes from, and a vault that works can get a remote without the terminal.

- **A Vault section** at the top of `src/app/settings/page.tsx` (`src/components/settings/VaultSettingsSection.tsx`, its parts in `src/components/settings/vault-settings-section/`):
  - The vault's folder, and where it comes from: **chosen in setup** or **`DEVVAULT_PATH` in `.env.local`**. With the second, a line says that it wins over the saved vault
  - Git: not in Git, no remote, or the remote's address with any login removed (`redactCredentials`)
  - No way to change the vault here; that is phase 36
- **Add a remote** (`src/actions/setup.ts`, `addRemoteToVault({ address })`): `addRemote` on the open vault, which checks the address with the server and refuses one that isn't empty
  - A dialog with the address field, from the Vault section and from the sync panel's **Local only** state (`src/components/dashboard/GitSyncPanel.tsx`)
  - States: idle; working ("Checking the address…"); refused (the reason under the field: not empty, unreachable, login failed, invalid, already has a remote); done (a toast, then **Sync** pushes the vault)
  - Works when `DEVVAULT_PATH` is set by hand too, as it changes the vault itself, not which one opens
- **A vault not in Git:** the section says so and names `git init`, as `devvault init` does
- **Unit tests** in `src/actions/setup.test.ts`: the remote is added; a non-empty remote, an invalid address and an existing remote are refused; a login in the address never reaches a message
- **End-to-end:** add a local bare repository as the remote from the Local only panel, then Sync pushes the vault; Settings shows the folder and the remote

## Open Questions

Defaults stand unless changed at load:

- Does the Vault section offer **Start Git** for a vault not in Git? Default: no, it names `git init`, because the setup code starts Git only while it saves the path, and with `DEVVAULT_PATH` set it must not save one
- Does Settings show the saved vault when `DEVVAULT_PATH` wins? Default: yes, one line, because otherwise the user can't tell what removing the variable would open

## Out of Scope

- Setting up the first vault: 41a
- Switching between vaults, or a list of them: phase 36
- Changing or removing a remote: the user's Git tools, until a phase asks for it

## Notes

- Depends on: 41a, for `src/actions/setup.ts`
- Open questions answered at load on 2026-12-16: both defaults kept
- Decided at `/todo spec` on 2026-12-16: with `DEVVAULT_PATH` set by hand the UI shows where the vault comes from; adding a remote still works
- Constraints:
  - Addresses can hold a login (`https://user:token@…`): show and log them only through `redactCredentials`
  - No vault, filesystem or Git code in the browser (`src/lib/client-boundary.test.ts`)
  - The sync panel keeps its 29a touch sizes and 29b focus rules
- **Deviations recorded during implementation:**
  - The folder shows as `~/…` inside the home folder (`toShownPath`). The coding standards keep repository paths out of client code, and the spec asks to show the folder: the spec won, as text in a server-rendered section only; no client component gets a path
  - A fourth Git state, `unreadable` (such as Git missing): its message shows in the section, so the rest of Settings still loads
  - `AiInfoRow` moved up to `src/components/settings/InfoRow.tsx`, as both sections use it now
  - The panel offers **Add remote** in the full sidebar only; the collapsed rail keeps its one control
  - After a remote is added the focus goes to **Sync** in the panel, and to the Vault heading in Settings, as the button that opened the dialog is gone
  - A new Git helper, `remoteAddress`, reads the address of `origin` or the only remote; `SyncButton` takes a `ref` for the focus
- Verification:
  - On a throwaway vault on port 3100, with `DEVVAULT_HOME=<temp>/home`; a local bare repository as the remote, and a probe with an empty `[credential] helper =` so the Mac's saved logins aren't used
  - Add a remote from the panel and from Settings; try a non-empty remote and a wrong address; Sync after adding pushes
  - 375px with touch, 1280px, light mode, keyboard only, no console errors
  - `npm run verify` passes

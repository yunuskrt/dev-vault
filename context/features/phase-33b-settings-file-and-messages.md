# Phase 33b — Settings File and Messages

## Status

Not Started

## Goals

An installed user has no project folder, so no `.env.local`. They put `OPENAI_API_KEY`, and `DEVVAULT_PATH` if they want it, in `~/.devvault/.env`, and every message names that file and `devvault init`.

- **`~/.devvault/.env`**, in the folder of `settings.json` (`DEVVAULT_HOME` when set), read by a shared loader in `src/lib/`:
  - A variable already set wins over the file: the terminal first, then `.env.local` from a source checkout, then this file
  - A missing file is normal; a file that can't be read gives one warning and DevVault goes on without it
  - Never prints a value
  - The CLI loads it first thing in `src/cli/index.ts`, so `sync` sees `DEVVAULT_PATH`, and `start` passes it on to the app
  - The app loads it once at server start (`src/instrumentation.ts`, or what Next 16.5 offers for it), so `npm run dev` and `npm run start` from the source read it too
- **Messages** that name `.env.local` name `~/.devvault/.env` instead, the terminal winning over it:
  - `src/lib/messages.ts`, `src/lib/ai/errors.ts`, `src/lib/vault/config.ts` (three), `src/actions/setup.ts`, `src/cli/init.ts`
  - `AiSettingsSection.tsx`, `VaultSettingsSection.tsx` (the `DEVVAULT_PATH` line no longer guesses which file set it) and `VaultSetup.tsx`
- **`npm run devvault -- init` becomes `devvault init`** on the setup screen (`VaultSetup.tsx`) and in the two saved-path messages in `config.ts`, as the CLI's own output already says
- **The README:** the source section says that `npm run devvault -- <command>` is `devvault <command>` there, and where `~/.devvault/.env` is. The full rewrite is phase 34
- **Tests:**
  - Unit: the loader's order (terminal, then `.env.local`, then the file), a missing file, an unreadable one, `DEVVAULT_HOME`, and that no value reaches the output
  - Unit: each changed message
  - End-to-end: the expectation for the setup screen in `e2e/cli.spec.ts` follows the new text; one test puts `DEVVAULT_PATH` in `<DEVVAULT_HOME>/.env` and the app opens that vault

## Open Questions

Defaults stand unless changed at load:

- Should Settings show where `~/.devvault/.env` is? Default: no new UI, only the messages name it, because the file is for the rare user who sets a key or a path by hand

## Out of Scope

- Typing the OpenAI key into Settings and saving it: not planned; a key stays out of `settings.json`
- The package itself and `npm run test:package`: 33a
- The README rewrite and the release: phase 34

## Notes

- Depends on: 33a, so the installed copy can be checked
- Decided at `/todo spec` on 2026-12-16: `~/.devvault/.env`, with the terminal winning over it; `.env.local` keeps working from the source
- Constraints:
  - No vault, filesystem or Git code in the browser: the loader runs on the server and in the CLI only (`src/lib/client-boundary.test.ts`)
  - Tests set `DEVVAULT_HOME` to a temp folder, so the real `~/.devvault` is never read or created
  - Never print values from `.env`, `.env.local` or `~/.devvault/.env`
- Verification:
  - A throwaway home with a fake `OPENAI_API_KEY=sk-fake-for-tests` and `DEVVAULT_PATH=<temp>/vault` in its `.env`; `npm run devvault -- start --port 3100 --no-open` opens that vault. Settings shows AI as set up without calling OpenAI
  - The setup screen and Settings at 375px and 1280px, in light mode and with the keyboard, the console clean
  - The installed copy from 33a's `npm run test:package` reads the file too
  - `npm run verify` passes

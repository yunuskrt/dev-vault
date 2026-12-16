# Phase 32a — devvault start

## Status

Completed

## Goals

`devvault start` runs the built app on this computer against the vault that `devvault init` or the setup screen chose, and prints where to open it.

- **The command** in `src/cli/start.ts`, added to `src/cli/program.ts`:
  - `devvault start [--port <port>] [--no-open]`, port 3000 by default
  - Runs Next's own `next start -H 127.0.0.1 -p <port>` from the app's folder, as a child process with the same environment, so `DEVVAULT_PATH`, `DEVVAULT_HOME` and `.env.local` work as they do for `npm run start`
  - Always on `127.0.0.1`: the app refuses other hosts (`src/proxy.ts`), and it is for this computer only
  - Before it starts, one line about the vault: its folder (`~` for the home folder, `toShownPath`), or that none is set up yet and the app will ask for one (41a's setup screen). A broken vault path is said too, and the app still starts, as its setup screen handles it
  - Prints the address once the server answers, such as `✓ DevVault is running at http://127.0.0.1:3000. Press Ctrl+C to stop.`
  - Then opens that address in the default browser, with the same opener as the drawer's Open (`spawnOpener` in `src/lib/vault/open-external.ts`, moved where both can use it). `--no-open` skips it. If the browser can't be opened, a warning says so and the app keeps running
  - Ctrl+C stops the app and exits with 0 and `DevVault stopped.`; if the app exits on its own, the CLI exits with its code
- **Refusals**, each one line that says how to fix it, exit code 1, nothing started:
  - A port that is not a whole number from 1 to 65535
  - A port in use: `Port 3000 is in use, maybe by DevVault itself. Use --port to choose another.`
  - No build of the app (`.next/BUILD_ID` missing): name `npm run build`
- **Unit tests** in `src/cli/start.test.ts`, with the child process and the port check passed in, so nothing really starts:
  - the arguments, the folder and the environment given to `next start`
  - each refusal, and that nothing is started after one
  - the vault line for a saved vault, `DEVVAULT_PATH`, no vault and a broken one
  - Ctrl+C and an app that exits on its own
  - the browser opened with the address once the app answers, not with `--no-open`, and a failed opener only warns
- **End-to-end** in `e2e/cli.spec.ts`: `devvault start --no-open` on a free port with a throwaway vault, `/api/ping` answers, the dashboard opens, Ctrl+C stops it and the port is free again

## Open Questions

Defaults stand unless changed at load:

- Should `start` build the app when no build is there? Kept at load: no, it names `npm run build`, because a build takes a minute and phase 33 ships the package already built
- Should `start` open the browser? Default was no; **changed at load on 2026-12-16: yes**, with `--no-open` to skip it

## Out of Scope

- `devvault sync`: 32b
- Running the app from the npm package, and the `devvault` command on the `PATH`: phase 33. Until then the command is `npm run devvault -- start`
- Running in the background, or as a service that starts with the computer

## Notes

- Depends on: none. 41a's setup screen covers starting without a vault
- Constraints:
  - CLI commands stay thin: the vault line uses `resolveVaultPath`, `isVaultPathSetByHand` and `toShownPath`, not a copy of them
  - Never on `0.0.0.0`: the local-only hardening fix relies on `127.0.0.1`
  - The user's dev server is on port 3000, so a test never uses it; a refusal there is the expected result
  - Every test that starts a process has a time limit
  - No test opens a real browser: the opener is passed in, and the end-to-end test uses `--no-open`
- **Deviations recorded during implementation:**
  - The opener moved to `src/lib/opener.ts` as `runOpener`, which says opened, unsupported or failed; the drawer's Open and `start` both use it, with their own messages
  - The real process, port, build and browser parts live in `src/cli/start-system.ts`; `runCli` takes them as `startSystem`, so tests pass a fake and nothing starts
  - `-p` works as well as `--port`, as for `next start`
  - Next's own banner is hidden, as it repeats the address; its errors still show
  - No time limit while the app starts: it waits until the app answers or exits, and Ctrl+C stops the wait
  - A second Ctrl+C exits at once, in case the app hangs while it stops. Found at test: the terminal and npm both pass on one Ctrl+C, so signals within 1 second count as one (`src/cli/interrupts.ts`); the e2e test runs `start` through npm and signals the whole group
- Verification:
  - `npm run devvault -- start --port 3100 --no-open` with `DEVVAULT_HOME=<temp>/home` and `DEVVAULT_PATH=<temp>/vault`, a seeded throwaway vault; open the address with the Playwright browser, then Ctrl+C. The real opener runs only in the unit tests' fake, so no browser window opens on this Mac
  - `--port 3000` while the user's dev server runs: the refusal, and their server keeps running
  - With no build: move nothing; check the refusal in the unit tests only, as the build folder is shared with the user's `npm run start`
  - `npm run verify` passes

# Phase 40b — `devvault mcp` and Release 0.3.0

## Status

Completed

## Goals

AI tools start DevVault's MCP server with one command, the README says how to connect each one, and 0.3.0 goes out on npm.

- **`devvault mcp`** (`src/cli/mcp.ts`, registered in `src/cli/program.ts`): serves `createMcpServer()` from 40a over stdio with `serveStdio` from `@modelcontextprotocol/server/stdio`
  - It uses the vault that `devvault start` uses: `DEVVAULT_PATH`, then the one saved by `devvault init`. Without one, every tool answers with an error that says to run `devvault init`
  - stdout carries only the protocol. The vault line, warnings and errors go to stderr
  - It ends when the AI tool closes it, and on Ctrl+C. A save that waits for its auto-commit is committed before it ends, or left uncommitted and safe, as the app leaves it
  - `devvault mcp` in a terminal prints to stderr what it is for and how to stop it, then waits
- **The bundle:** `scripts/build-cli.ts` keeps `@modelcontextprotocol/*` external, so npm installs it as a dependency. `npm run test:package` starts `devvault mcp` from the installed package, connects a client over stdio, searches, saves an item and reads it back
- **End-to-end** (`e2e/mcp.spec.ts`): an item that an AI tool saves through `devvault mcp` shows in the app, and an item deleted there is gone from it
- **README:** "Use with AI tools":
  - What the AI tool may do, and that it can't commit or sync
  - That an AI tool asks before it deletes only if it respects the warning, so check what it is about to do
  - Commands to add it: `claude mcp add devvault -- devvault mcp` for Claude Code, and the JSON for Claude Desktop and Cursor
  - That it needs a global install, as `npx` would download the whole app each time
- **Release 0.3.0,** as in `context/docs/release-manual-testing.md`, Parts 4 to 7: the version, the changelog, the publish by the user, the install from npm, the tag and a GitHub release

## Open Questions

Defaults stand unless changed at load:

- **Is the command `devvault mcp`?** Default: yes. It is short, and the name AI tools' docs use
- **Does the README show a config for every AI tool?** Default: Claude Code, Claude Desktop and Cursor. Others take the same command
- **Is it tried with a real AI tool?** Default: yes, with Claude Code on a throwaway vault, as the user's own step: they add the server, ask it to find and save an item, and see it in the app. No real AI tool is ever pointed at `~/devvault` while testing

## Out of Scope

- The tools themselves: 40a
- A server over HTTP, a token or a second computer
- Several vaults: phase 36

## Notes

- Decided at /todo spec on 2026-12-18: it ends with release 0.3.0
- Depends on: 40a
- Constraints:
  - A test of `devvault mcp` sets `DEVVAULT_HOME` to a temp folder and `DEVVAULT_PATH` to a throwaway vault
  - Every script that starts `devvault mcp` has a time limit, and each wait in it fails with a message
  - Nothing is published, tagged or pushed without the user's word. `npm publish` and the GitHub release are the user's steps
- Verification: `npm run verify`, `npm run test:package`, green CI on three systems, the install from npm, and Claude Code with a throwaway vault
- Deviations recorded during implementation:
  - A waiting auto-commit is committed when `devvault mcp` ends, by the new `flushPendingAutoCommits` in `src/lib/vault/mutations/auto-commit.ts`: unref'd timers would otherwise be dropped as the process exits
  - `serveStdio` gives no promise for the end, so `src/cli/mcp-system.ts` listens for stdin's `end` and `close`, as the SDK's transport does, and Ctrl+C goes through the CLI's interrupt handler: exit code 0, no "Stopped."
  - Without a vault, the tools say "Ask the user to run `devvault init`…", a new message in `src/mcp/results.ts`; the app's says nothing of the command
  - `scripts/build-cli.ts` needed no change: `packages: 'external'` already keeps every package out of the bundle
  - The README uses `claude mcp add --scope user devvault -- devvault mcp`, so the vault is there in every project, not only the one it was added in. It also gives the full-path and Windows (`cmd /c`) forms, and lists Claude Desktop, Cursor and Windows under "Not tested yet"
  - The version is 0.3.0 and `CHANGELOG.md` has its entry, as "Unreleased" until the day of the publish, as for 0.2.0
  - Found at review: SIGTERM ends `devvault mcp` as closing stdin does, so a waiting auto-commit is made then too
  - Known limit, found at review: a save still running when the AI tool hangs up finishes, but its auto-commit starts after the flush and is dropped as the process exits. The file stays on disk, uncommitted. Rare, as the AI tool didn't wait for the answer; waiting for the save queue isn't worth the code
- Tried by the user with Claude Code on 2026-12-18, on a throwaway vault and this branch's build: `/mcp` connected with 9 tools, a note was saved and found, and it showed in the app
- Claude Desktop: skipped by the user on 2026-12-18; it stays under "Not tested yet" in the README, with Cursor and Windows
- Released on 2026-12-18 as 0.3.0, from `7bb6974`:
  - CI was green on Ubuntu, Windows and macOS for that commit (run 50306055856)
  - Installed from npm in a temp folder: `--version`, `init --remote` and `sync` worked; `devvault mcp` listed 9 tools, saved a note and found it, with only the vault line on stderr; `start` showed the note
  - The tag `v0.3.0` and the GitHub release are out
  - Not tried: Claude Desktop, Cursor, and the npm package on Windows or Linux

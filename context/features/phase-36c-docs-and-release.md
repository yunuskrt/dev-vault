# Phase 36c — Docs and Release 0.4.0

## Status

Completed

## Goals

The README and the docs describe several vaults, and 0.4.0 goes out on npm.

- **README:**
  - "Several vaults": how to add one (`devvault init`, or **Add a vault** in Settings), switch (`devvault use`, Settings, the palette) and forget one, and that forgetting keeps the files
  - `devvault vaults`, `devvault use` and `devvault forget` under Commands, and `devvault init`'s new wording
  - In "Use with AI tools": `devvault mcp` keeps the vault it started with; restart it in the AI tool to use another
  - "Not tested yet" keeps the hand checks that Phase 36 left as gaps
- **Context docs:** `context/docs/git-vault-architecture.md` § open questions, item 2, says how several vaults work; `project-overview.md` lists switching vaults under the CLI and the app
- **`npm run test:package`** also lists the vaults, switches with `devvault use` and back, from the installed package
- **Release 0.4.0,** as in `context/docs/release-manual-testing.md`, Parts 4 to 7: the version, the changelog, the publish by the user, the install from npm, the tag and a GitHub release

## Out of Scope

- The list and the CLI: 36a. The screens: 36b
- The hand checks of Known gaps: they move to Deferred at `/todo done`

## Notes

- Depends on: 36b
- Constraints:
  - Nothing is published, tagged or pushed without the user's word. `npm publish` and the GitHub release are the user's steps
  - The install from npm runs in a temp folder with `DEVVAULT_HOME` set there and `DEVVAULT_PATH` empty
- Deviations recorded during implementation:
  - The README also gets a row for "That vault's folder is missing" under When something goes wrong, and the settings row names the list of vaults
  - "Not tested yet" also names a Git login over SSH, from Phase 36's gaps, and several vaults in Safari, as they came after the Safari check
  - The package test checks `use` by the names `devvault vaults` prints, as Windows shows a temp folder under home with `~`
  - The 36b touch test of the vault list waits for the code editor in Settings: its stand-in scrolls sideways until then, which failed 1 run in 12
  - The release of 0.4.0 waits, decided on 2026-12-19 after the review: the user commits, merges and pushes 36c, then checks the app by hand and makes a website for it before the publish. The version is 0.4.0 and the changelog says `Unreleased`; the publish, the install from npm, the tag and the GitHub release (Parts 5 to 7) are still to do
- Verification: `npm run verify`, `npm run test:package`, green CI on three systems, and the install from npm: two vaults, `use`, and the app showing the open one on port 3100

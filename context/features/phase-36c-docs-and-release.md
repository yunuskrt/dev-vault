# Phase 36c — Docs and Release 0.4.0

## Status

Not Started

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
- Verification: `npm run verify`, `npm run test:package`, green CI on three systems, and the install from npm: two vaults, `use`, and the app showing the open one on port 3100

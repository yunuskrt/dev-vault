# DevVault

A Git-native developer knowledge hub for snippets, prompts, notes, commands, links, files and images. One local Next.js app, with a CLI to come. The vault is a separate Git repository of Markdown files; there is no database.

## Context Files

Read the following to get the full context of the project:

- @context/project-overview.md
- @context/coding-standards.md
- @context/ai-interaction.md
- @context/current-feature.md
- @AGENTS.md

`context/todo.md` holds the build phases and is read on demand by `/todo`. What else is in `context/` is listed in `context/README.md`.

## Commands

- **Dev server**: `npm run dev` (runs on http://localhost:3000)
- **Everything, before a commit**: `npm run verify` (`check`, then the end-to-end tests; skips them if this same code has passed)
- **All checks**: `npm run check` (typecheck, lint, format check, tests, build)
- **Typecheck**: `npm run typecheck`
- **Lint**: `npm run lint` (`npm run lint:fix` fixes what it can)
- **Format**: `npm run format` (`npm run format:check` only reports)
- **Tests**: `npm test`
- **End-to-end tests**: `npm run test:e2e` (builds, then Playwright on throwaway vaults; not part of `check`)
- **Slow end-to-end test**: `npm run test:e2e:slow` (the AI timeout, about two minutes; `test:e2e` skips it)
- **Prove tests**: `npm run break -- <list.json>` (breaks the code in memory, one rule at a time; see `scripts/break-code.ts`)
- **Build**: `npm run build`
- **Production server**: `npm run start`
- **Set up a vault**: `npm run devvault -- init` (changes which vault the user's app opens; test with `DEVVAULT_HOME` in a temp folder)
- **Run the built app**: `npm run devvault -- start` (`--port`, `--no-open`)
- **Sync a vault**: `npm run devvault -- sync` (`-m`; commits and pushes, so only with `DEVVAULT_PATH` on a throwaway vault)
- **Seed a vault**: `DEVVAULT_PATH=<path> npm run seed`

## Important

- Ask every question in English and Turkish, with the options in both too (`context/ai-interaction.md` § Questions in English and Turkish)
- Do not add Claude to any commit message: no "Co-authored-by", no "Generated with"
- History entries in `current-feature.md` are one line of at most 75 characters
- Do not edit `context/todo.md` unless told to by a prompt or a skill
- Never write to, commit in or sync the user's real vault while testing; use a throwaway one (`context/ai-interaction.md`)
- No vault, filesystem or Git code in the browser, always

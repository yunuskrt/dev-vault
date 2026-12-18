# Current Feature: 40b devvault mcp and Release 0.3.0

## Status

<!-- Not Started|In Progress|Completed -->

In Progress

## Goals

<!-- Goals & requirements -->

- `devvault mcp` in `src/cli/mcp.ts`, registered in `src/cli/program.ts`: serves `createMcpServer()` over stdio with `serveStdio`
- It uses the vault of `devvault start`: `DEVVAULT_PATH`, then the one saved by `devvault init`; without one, every tool says to run `devvault init`
- stdout carries only the protocol; the vault line, warnings and errors go to stderr
- Ends when the AI tool closes it, and on Ctrl+C; a waiting auto-commit is committed, or left uncommitted and safe as the app does
- Run in a terminal, it prints to stderr what it is for and how to stop it, then waits
- `scripts/build-cli.ts` keeps `@modelcontextprotocol/*` external; `npm run test:package` starts it from the installed package, then searches, saves and reads back over stdio
- `e2e/mcp.spec.ts`: an item saved through `devvault mcp` shows in the app; one deleted there is gone
- README "Use with AI tools": what it may do, no commit or sync, check before a delete, Claude Code, Claude Desktop and Cursor setup, a global install
- Release 0.3.0 per `context/docs/release-manual-testing.md` Parts 4–7: version, changelog, the user's publish, install from npm, tag, GitHub release

## Notes

<!-- Any extra notes -->

- Spec: context/features/phase-40b-mcp-command-and-release.md
- Decided at /todo spec: the phase ends with release 0.3.0
- Defaults taken at load: the command is `devvault mcp`; the README shows Claude Code, Claude Desktop and Cursor; the user tries it with Claude Code on a throwaway vault
- Depends on: 40a (`src/mcp/`, merged as 95cf5ab)
- Constraints: tests set `DEVVAULT_HOME` to a temp folder and `DEVVAULT_PATH` to a throwaway vault; every script that starts `devvault mcp` has a time limit and failing waits
- Nothing is published, tagged or pushed without the user's word; `npm publish` and the GitHub release are the user's steps
- Out of scope: the tools (40a); HTTP, tokens, another computer; several vaults (36)
- Verification: `npm run verify`, `npm run test:package`, green CI on three systems, the install from npm, Claude Code on a throwaway vault. Never `~/devvault`
- Deviations recorded during implementation:
  - On its end, `devvault mcp` commits a waiting auto-commit (`flushPendingAutoCommits`)
  - It waits for stdin's end itself; Ctrl+C ends it with code 0
  - Without a vault, tools ask the AI tool to have the user run `devvault init`
  - `build-cli.ts` unchanged: every package was already external
  - README: `claude mcp add --scope user`; full path and Windows forms; not-tested list
  - 0.3.0 and its changelog entry are in; the date goes in on publish day
  - Review: SIGTERM ends it like stdin's end; a save running at hang-up loses its auto-commit

## History

<!-- One line per feature, at most 75 characters. Earliest to latest -->
<!-- Full entries up to phase 14: context/docs/feature-history.md -->

- 01 Mock Data: item types, 6 collections, 12 items, domain types.
- 02 Dashboard Shell: shadcn setup, dark theme tokens, page layout.
- 03 Sidebar: collapsible rail, mobile sheet, type routes, live counts.
- 04 Dashboard Main: stats, recent collections, pinned, grid/list toggle.
- 03 Sidebar UI: type icons and colours, sections, sticky header, footer.
- 05 Item Data: many-to-many collections, optional descriptions.
- 05 Item Cards: accent, description, copy button, toasts, fixed size.
- 05 Pin and Favorite: items only, pinned stat replaces collections'.
- 05 Collection Cards: type icons, description, actions menu (inert).
- 06 Item Type Page: sortable /items/[type] list, shared grid and toggle.
- 06 Collection and Favorites Pages: one shared browser, card links.
- 06 All Collections Page: /collections grid with five sort orders.
- 07 Code Scan: Item union, reverse indexes, shared sort helpers.
- 07 Component Dedupe: SortSelect, EmptyState, ColorDot, TypeIcon.
- 07 Lib Structure: types in src/types, mappers split from accessors.
- 08 Vault Foundation: config, safe paths, frontmatter, reader, seed.
- 09 Sidebar Data: nav built on the server, client-boundary test.
- 10 Read Model: app reads the vault, mock-data gone, setup screen.
- 11 Git Status: GitService on simple-git, real sync panel states.
- 12 Writes and Commits: server actions, write queue, upload, assets.
- 13 Remote Sync: one Sync button, fetch then decide, paused state.
- 14 Conflicts: keep mine/theirs dialog, abort, vault issues list.
- 15 Lint & Format: ESLint, Prettier, both in check; code formatted.
- 16 Dependency Updates: Next 16.5, simple-git 4, Zod; audit clean.
- 17a Findings and Imports: Git and code notes, @/ imports enforced.
- Fix Git Lock: page loads or a busy Git no longer make a save fail.
- 17b Vault and Git Comments: one-line comments, enforced by lint.
- 17c App Comments: one-line comments and the lint rule everywhere.
- 18a Item Drawer: cards open a side drawer, kept in the URL (?item=).
- 18b Drawer Content: coloured code, Markdown, links, images and files.
- 19a Favorite, Pin and Copy: in the drawer and cards; scroll stays put.
- 19b Delete and Commit: from the drawer, which no longer waits for a save.
- 20a New Item: one dialog for five types, safe links, asks before loss.
- 20b Edit Item: edit in the drawer, keeps hand-written keys and text.
- 20c Editors: CodeMirror for code, Write and Preview tabs for Markdown.
- 37a Editor Settings: font size, tab size, wrapping; smart indentation.
- 37b Editor Themes: six themes for code, the same in form and drawer.
- 21a Upload Fixes: own uploads only, no ignored files, no lost files.
- Fix Lost Files: a new item, title or edit never replaces another file.
- 21b Upload Form: images and files in the New Item form, with progress.
- 21c Show Files: image gallery, file rows, text previews, downloads.
- 21d Import Files: many files at once, checked in a list, then saved.
- 22a Collection Dialogs: new, edit and delete; odd ids open their page.
- 22b Item Collections: choose collections in item forms, with search.
- Fix Dialog Keys: New Item and collection dialogs no longer share a key.
- 39a Server Sort: item lists sorted on the server, kept in the URL.
- 39b Pages: 25, 50 or 100 items per page, with the size in a cookie.
- Fix Windows Tests: check passes on Windows; 8 Unix-only tests skip there.
- 23a Search Index: MiniSearch on the server, /api/search, top 20 results.
- 23b Search Drop-Down: header search list, keyboard, opens the drawer.
- 24 Command Palette: Cmd+K finds items and pages, and runs actions.
- Fix Delete Wildcards: deleting an item never deletes other files.
- Restructure Code: mutations.ts split in seven, shared action helpers.
- Fix Lost Changes: resolving or deleting never loses another change.
- 25a AI Client: server-only OpenAI client, clear errors, tests offline.
- Fix Boundary Imports: bare imports and comments no longer hide imports.
- 25b AI Settings: AI section, Test connection with Cancel, fake server.
- 26a AI Suggestions Server: tag and summary routes, vault tags, cleaning.
- 26b AI Suggestions in the Drawer: suggest tags and summary, then save.
- 26c AI Suggestions in the Forms: tags and summary fill the form fields.
- 27a AI Answers Server: explain, optimize and ask routes; own limits.
- 27b Explain and Ask: explain code or ask one question, in the drawer.
- 27c Optimize a Prompt: compare two versions in the drawer, then save.
- 28a Error and Empty Pages: not found, failed, setup and empty lists.
- 28b Slow and Failed Navigation: spinner on slow clicks, page is kept.
- 28c Fresh State on Return: the page refreshes when you come back to it.
- Fix Drawer Collection Link: it asks before unsaved edits are lost.
- 29a Touch and Small Screens: 44px targets, top toasts, tablet rail.
- 29b Keyboard, Focus and Contrast: skip link, focus after Open, contrast.
- Refactor After 29: one AI status prop, drawer parts, no refresh on Open.
- Fix Local-Only Hardening: local requests only, Open never runs a file.
- 30a E2E Setup and Item Flows: Playwright on throwaway vaults, 16 tests.
- 30b E2E Sync and Conflicts: 12 tests; Complete merge goes on correctly.
- 30c E2E AI Flows: every AI button and failure, with a fake OpenAI.
- 30d Touch, Return and Real Checks: 25 tests, menus and tabs fit a finger.
- 31a Vault Setup: create, connect or clone a vault; its path is saved.
- 31b devvault init: one command to create, connect or clone a vault.
- Faster Workflow: verify skips passed code, break tool, split tests.
- 41a Setup Screen: create, use or clone a vault from the app's screen.
- 41b Vault Settings: where the vault comes from; add a remote in the app.
- 32a devvault start: run the built app on 127.0.0.1 and open the browser.
- 32b devvault sync: commit DevVault's files, then pull and push.
- 33a Package Build: npm pack makes one tarball with the CLI and the app.
- 33b Settings File: ~/.devvault/.env for the key and path; devvault init.
- 34a CI and Platforms: CI on three systems, safe saves, English Git.
- 34b Release Files: npm details, MIT, README, no build path in package.
- 34c Publish: devvault 0.1.0 on npm, with a tag and a GitHub release.
- Fix Sync Lost Notes: Sync keeps every note; released as 0.1.1.
- Change Remote: change or remove a remote in Settings; released as 0.2.0.
- Fix Edge Build Warning: Node-only start-up code in its own file.
- 40a MCP Tools: nine tools to search, read and change items, by revision.

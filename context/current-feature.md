# Current Feature: 34a CI and Platforms

## Status

<!-- Not Started|In Progress|Completed -->

In Progress

## Goals

<!-- Goals & requirements -->

- CI workflow `.github/workflows/ci.yml` on every push to `main` and every pull request: Ubuntu, Windows and macOS, Node 22; `npm ci`, `npm run check`, Playwright Chromium, `npx playwright test`, `npm run test:package`; Git name and email set; Playwright report kept on failure; no secrets
- Fixes for what fails on Linux or Windows, each recorded as a deviation with its cause; the Windows Ctrl+C path (`stop-app.ts`, `start-system.ts`) checked against Node's docs, with a unit test for what differs
- `npm run test:package` works on all three systems (`tar`, the prefix's `bin` folder, `devvault.cmd`)
- Git messages in English whatever the user's language: set on our process in `simple-git-service.ts`, let through simple-git; only messages change, not file names; reason in `git-vault-notes.md`; unit test with a non-English language (skips without Git translations)
- ESLint 10 if `npm run lint` passes with no rule turned off; otherwise stay on 9 and record why

## Notes

<!-- Any extra notes -->

- Spec: context/features/phase-34a-ci-and-platforms.md
- Depends on: 33b
- Answered at load: the repository is public, so the full matrix runs on every push and pull request; ESLint 10 is tried
- Pushing a branch to GitHub to see CI run needs the user's yes at `/feature test`; `/feature complete` pushes `main`
- Don't skip more Windows tests to make CI green: fix the cause or record why
- `src/lib/client-boundary.test.ts` stays as it is
- Verification: `npm run verify` and `npm run test:package` on macOS; the Git language unit test, and by hand with another installed language on a throwaway repository; the CI run green on all three systems, its link in the spec
- Not checkable here: Ctrl+C in a real Windows terminal
- **Deviations recorded during implementation** (reasons in the spec):
  - Git's language is set with `LANGUAGE=en`; opened apps and browsers don't get it
  - Ctrl+C on Windows needed a fix: DevVault waits for the app instead of ending it at once
  - `.gitattributes` keeps LF on Windows
  - ESLint 10.17.0, although three plugins don't name it as supported
  - On Windows the package test and the `devvault start` test end the app with `taskkill`
  - CI adds German on Linux; here Git's language was only measured with GNU gettext
  - The unit tests have their own Git settings, as Git for Windows uses CRLF
  - Saving an item or collection never leaves half a file: a fault CI found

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

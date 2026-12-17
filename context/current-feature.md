# Current Feature: Change or Remove a Remote

## Status

<!-- Not Started|In Progress|Completed -->

In Progress

## Goals

<!-- Goals & requirements -->

- Settings gets **Change** and **Remove** in the Remote row, without the terminal
- Change: asks the server first and keeps the old address if it fails; accepts an empty repository or one that shares history with this vault, refuses any other; fetch and push both go to the new one; the sidebar is right at once
- Remove: asks first, and says that items and history stay here and the repository on the host isn't deleted; then **Local only**
- **Add remote** and `devvault init --remote` accept the same vault too, so a removed remote can be added again
- All act on the remote that Sync uses, and Settings shows that one
- Refused while a rebase or merge is paused; never at the same time as a Sync or a commit
- The "No remote configured" toast names the app, not the terminal
- README: adding, changing and removing a remote, and what to do after a repository was deleted, renamed or moved
- Tests on real repositories, with `npm run break` for the rules that guard data; end-to-end in `e2e/remote.spec.ts`
- Release 0.2.0: the version, the changelog, the publish by the user, the tag and a GitHub release

## Notes

<!-- Any extra notes -->

- Spec: context/features/change-remote.md
- Decided at load: only an empty repository or the same vault is accepted; released on its own as 0.2.0
- Defaults taken at load: Change and Remove are in Settings only; the Change dialog says that the old repository isn't deleted and no longer gets changes; no CLI commands
- Measured: `set-url` keeps the old `origin/main` until a `fetch --prune`, and keeps a separate push address; `git remote remove` keeps commits and edits but also runs during a paused rebase; fetching by address and `git merge-base` tell the same vault from another project
- Show and log addresses only through `redactCredentials`; no Git code in the browser
- Focus: after Change its button, after Remove the Vault heading; 29a touch sizes
- Out of scope: several remotes, creating or deleting a repository on the host, switching vaults (phase 36)
- Nothing is published, tagged or pushed without the user's word
- Verification: throwaway vaults on port 3100 with `DEVVAULT_HOME` in a temp folder; 375px with touch, 1280px, light mode, keyboard, console; `npm run verify`, `npm run test:package`, green CI, then the install from npm
- Deviations recorded during implementation:
  - Added: Sync makes a branch follow the remote's branch of the same name if it follows none. Without it, a remote that was added back said "Already up to date" while it was behind. 0.1.1 has this bug for a remote added with Git
  - Added: both dialogs warn when commits from the remote aren't in the vault yet, as Change and Remove drop the only copy on this computer
  - The history check compares first commits in a throwaway repository, not `git merge-base` in the vault: a wrong address must not download another project into it
  - `AddRemoteDialog` is now a thin part over the new `RemoteDialog`, which Change uses too
  - The message for a repository that isn't empty now says that its commits aren't from this vault, and the one for an existing remote points to Change in Settings
  - Added: a host that answers "not found" over HTTPS gives "Could not reach the remote". It gave a general Git error, also in Sync
  - The code is in `src/lib/git/remote.ts` and `remote-in-use.ts`, not in `setup.ts`, to keep each file small
  - Added after the review: the check uses the vault's own connection settings (`connection-config.ts`), and works with `safe.bareRepository` and in a shallow clone. Remove names the other remote if there is one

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

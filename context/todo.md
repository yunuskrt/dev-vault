# DevVault — Build Phases

Line order is build order. The current phase is the first `- [ ]` line.

Workflow per phase: `/todo current` → `/todo spec` → `/feature load <spec>` → `/feature start` → `/feature test` → `/feature review` → `/todo done` → `/feature complete`.

This file is for developer-side use and is edited only through `/todo` or on request.

---

## Part 1 — Dashboard & Vault

- [x] **Phase 01 — Mock Data**: Item types, collections and items to build the UI against.
- [x] **Phase 02 — Dashboard Shell**: shadcn setup, dark theme tokens and the page layout.
- [x] **Phase 03 — Sidebar**: Collapsible rail, mobile drawer, types and recent collections.
- [x] **Phase 04 — Dashboard Main Area**: Stats, recent collections, pinned and recent items.
- [x] **Phase 05 — Cards**: Item and collection cards, copy button, many-to-many collections.
- [x] **Phase 06 — List Pages**: Type, collection, favorites and all-collections pages with sorting.
- [x] **Phase 07 — Code Cleanup**: Strict `Item` union, shared helpers, types split from data.
- [x] **Phase 08 — Vault Foundation**: Markdown and frontmatter reader, safe paths, seed script.
- [x] **Phase 09 — Sidebar Data**: Nav built on the server so no vault code reaches the browser.
- [x] **Phase 10 — Read Model**: The app reads the vault from disk; setup screen when it can't.
- [x] **Phase 11 — Git Status**: `GitService` on `simple-git` and a sidebar panel with real state.
- [x] **Phase 12 — Writes & Commits**: Server Actions for items and collections, explicit commit.
- [x] **Phase 13 — Remote Sync**: Fetch, pull and push behind one Sync button.
- [x] **Phase 14 — Conflicts**: Resolve, finish or abort a merge in the app; list unreadable files.

## Part 2 — Groundwork

- [x] **Phase 15 — Lint & Format**: ESLint and Prettier, both added to `npm run check`.
- [x] **Phase 16 — Dependency Updates**: Next.js, `simple-git` 4 and Zod; clear `npm audit` for production.
- [x] **Phase 17 — Convention Cleanup**: Short comments, `@/` imports; Git findings saved to a doc first.

## Part 3 — Items

- [x] **Phase 18 — Item Drawer**: Click a card to read the full item: code, prose, link, image or file.
- [x] **Phase 19 — Item Actions**: Copy, favorite, pin, delete and commit from the drawer.
- [x] **Phase 20 — Create & Edit Items**: New Item and edit forms with Markdown and code editors, tags.
- [x] **Phase 37 — Editor Settings**: Font size, tab size, word wrap and theme for the code editor.
- [x] **Phase 21 — Files & Images**: Upload form, image previews, download, import from files.
- [x] **Phase 22 — Collection Management**: Create, edit and delete collections; assign items to them.
- [x] **Phase 39 — Pagination**: 25, 50 or 100 items per page on every item list.

## Part 4 — Search

- [x] **Phase 23 — Full-Text Search**: Search titles, content, tags and types from the header bar.
- [x] **Phase 24 — Command Palette**: Keyboard shortcut to find an item or run an action.

## Part 5 — AI

- [x] **Phase 25 — AI Foundation**: Server-only OpenAI client, key setup, errors and a clear "no key" state.
- [x] **Phase 26 — Auto-Tag & Summarize**: Suggestions in the drawer, saved only when accepted.
- [x] **Phase 27 — Explain, Optimize & Ask**: Explain code, improve a prompt, ask about an item.

## Part 6 — Quality

- [x] **Phase 28 — System States**: Loading, error and not-found pages for every route.
- [ ] **Phase 29 — UI & Accessibility Pass**: Mobile, tablet, keyboard, focus and contrast.
- [ ] **Phase 30 — E2E Suite**: Playwright flows over a throwaway vault and a local remote.

## Part 7 — CLI & Release

- [ ] **Phase 31 — CLI Init**: `devvault init` creates or connects a vault and remembers where it is.
- [ ] **Phase 32 — CLI Start & Sync**: `devvault start` runs the app; `devvault sync` commits, pulls, pushes.
- [ ] **Phase 33 — Packaging**: App and CLI in one npm package, tested from a clean install.
- [ ] **Phase 34 — Release**: CI, README, license and changelog, then publish to npm.

## Part 8 — After Release

- [ ] **Phase 40 — MCP Server**: AI tools on the same computer search, read and save vault items.
- [ ] **Phase 35 — Item History**: See an item's past versions and restore one.
- [ ] **Phase 36 — Multiple Vaults**: Add, switch and manage vault repositories.

---

## Known gaps and decisions

`/todo spec` reads the rows for its phase: gaps become Goals, decisions become Open Questions. Delete a row once its phase is done.

| Phase | Kind | What |
| --- | --- | --- |
| 29 | Gap | The mobile header logo differs from the sidebar logo |
| 29 | Gap | A toast covers the drawer's Commit button for a few seconds, and all of it on a phone |
| 29 | Gap | Dialog icon buttons (Close, Back, an import row's Remove) are 28px high, a collection chip's Remove 32px on touch: small |
| 29 | Gap | After **Open** in the "Created" toast the focus stays behind the drawer, so Tab moves through the hidden page |
| 29 | Gap | **Open in editor** in the vault issues list skips `callAction`, so with the server gone it fails without a toast |
| 30 | Gap | A rejected Git login has only been tested by matching its error text |
| 30 | Gap | The AI timeout and "OpenAI down" have only been tested in unit tests; the fake OpenAI server offers neither |
| 30 | Gap | Enter pressed before the search results arrive has only been tested by hand, in the palette and the header search |
| 30 | Gap | Tags, Summarize, Explain, Optimize and Ask have only been tried against the fake OpenAI server, never the real model |
| 30 | Gap | Whether the real model rewrites a 20,000-character prompt within the 60-second timeout is unknown |
| 30 | Gap | Closing the drawer while an AI suggestion saves has only been tested by hand, and only with **Use this** |
| 30 | Gap | The refresh on return has only been tried with simulated focus events, not real window switches or the file chooser |
| 31 | Decide | CLI folder, and how it shares `src/lib/` with the app |
| 31 | Gap | In a vault inside a bigger repository Commit finds nothing to commit; support it, or refuse it at setup |
| 33 | Gap | AI raises the Node version DevVault needs to 22 (`openai` 7); set `engines` and test the package on it |
| 34 | Decide | ESLint 9 gets no more updates; move to 10 once the plugins in `eslint-config-next` support it |
| 34 | Decide | npm package name (check it is free) and license |
| 40 | Decide | Which actions AI tools get; may they delete, commit and sync |

## Deferred

Not phases yet. Promoted into a part above only when scoped.

- VS Code extension, browser extension, hosted version or public demo
- Side-by-side merge editor
- File watcher that refreshes an idle page
- Custom item types
- HTTP API and a remote CLI

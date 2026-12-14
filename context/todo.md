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
- [ ] **Phase 19 — Item Actions**: Copy, favorite, pin, delete and commit from the drawer.
- [ ] **Phase 20 — Create & Edit Items**: New Item and edit forms with Markdown and code editors, tags.
- [ ] **Phase 37 — Editor Settings**: Font size, tab size, word wrap and theme for the code editor.
- [ ] **Phase 38 — Paste Box**: Paste text on the dashboard, check the guessed type, save.
- [ ] **Phase 21 — Files & Images**: Upload form, image previews, download, import from files.
- [ ] **Phase 22 — Collection Management**: Create, edit and delete collections; assign items to them.
- [ ] **Phase 39 — Pagination**: 25, 50 or 100 items per page on every item list.

## Part 4 — Search

- [ ] **Phase 23 — Full-Text Search**: Search titles, content, tags and types from the header bar.
- [ ] **Phase 24 — Command Palette**: Keyboard shortcut to find an item or run an action.

## Part 5 — AI

- [ ] **Phase 25 — AI Foundation**: Server-only OpenAI client, key setup, errors and a clear "no key" state.
- [ ] **Phase 26 — Auto-Tag & Summarize**: Suggestions in the drawer, saved only when accepted.
- [ ] **Phase 27 — Explain, Optimize & Ask**: Explain code, improve a prompt, ask about an item.

## Part 6 — Quality

- [ ] **Phase 28 — System States**: Loading, error and not-found pages for every route.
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
| 19 | Decide | Should a favorite or pin change `updatedAt`? It does now, which reorders "Recently updated" |
| 19 | Gap | The first refresh after the drawer opens scrolls the list behind it to the top (`docs/code-notes.md` § Address and scroll) |
| 20 | Gap | New Item and New {Type} buttons do nothing on click |
| 20 | Gap | A link item can be saved with a `javascript:` or `file:` address; accept only `http` and `https` in the form |
| 20 | Decide | Edit inside the drawer or full screen; which Markdown and code editors |
| 21 | Gap | An upload hidden by the user's Git ignore rules reports success but is never committed; refuse it first |
| 22 | Gap | New Collection and the card menu's Edit and Delete do nothing on click |
| 22 | Gap | A collection's description is missing from its own page |
| 22 | Gap | A collection whose id has a space gives 404 on its own page; only hand-written ids can |
| 23 | Gap | The header search box is read-only |
| 23 | Decide | MiniSearch or FlexSearch; index on the server or in the browser |
| 26 | Decide | Where an accepted summary is saved: `description`, a new field, or not at all |
| 28 | Gap | An idle page keeps old Git status until the next navigation |
| 29 | Gap | The mobile header logo differs from the sidebar logo |
| 30 | Gap | A rejected Git login has only been tested by matching its error text |
| 31 | Decide | CLI folder, and how it shares `src/lib/` with the app |
| 34 | Decide | ESLint 9 gets no more updates; move to 10 once the plugins in `eslint-config-next` support it |
| 34 | Decide | npm package name (check it is free) and license |
| 37 | Decide | Save editor settings in the vault or only on this computer |
| 39 | Decide | Sorting moves from the browser to the server; keep the chosen sort in the URL or a cookie |
| 40 | Decide | Which actions AI tools get; may they delete, commit and sync |

## Deferred

Not phases yet. Promoted into a part above only when scoped.

- VS Code extension, browser extension, hosted version or public demo
- Side-by-side merge editor
- File watcher that refreshes an idle page
- Custom item types
- HTTP API and a remote CLI

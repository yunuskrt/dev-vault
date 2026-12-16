# Plan: Using DevStash as a Reference

How DevVault's open phases will use what [DevStash](https://github.com/bradtraversy/devstash) already worked out. Written and carried out on 2026-12-14.

DevStash is a similar app with accounts and a database. It has no Git sync and no CLI. Its [course resources](https://github.com/bradtraversy/coding-with-ai-course-resources) are mostly an older copy of the same specs; the only extra we need is the Playwright spec.

## Rules

- **Take the behaviour, not the code.** How a feature looks, what it asks and what went wrong are useful. Their data code assumes Prisma and accounts
- **Our files win** when the two disagree: `project-overview.md`, `coding-standards.md` and our screenshots
- **Only `context/docs/devstash-*.md` may name DevStash.** Specs, code and commits don't
- Both repositories use the MIT license. If we ever copy real code, its license notice comes with it

## The notes

Four short notes in `context/docs/`, already adapted to the vault. `/todo spec` reads the matching one before it writes a phase's spec.

| File | Phases | DevStash specs it uses |
| --- | --- | --- |
| `devstash-items.md` | 18–22, 37, 39 | [drawer](https://github.com/bradtraversy/devstash/blob/150484b/context/features/item-drawer-spec.md), [edit](https://github.com/bradtraversy/devstash/blob/150484b/context/features/item-drawer-edit-spec.md), [create](https://github.com/bradtraversy/devstash/blob/150484b/context/features/item-create-spec.md), [code editor](https://github.com/bradtraversy/devstash/blob/150484b/context/features/code-editor-spec.md), [Markdown editor](https://github.com/bradtraversy/devstash/blob/150484b/context/features/markdown-editor-spec.md), [pin](https://github.com/bradtraversy/devstash/blob/150484b/context/features/pinned-spec.md), [upload](https://github.com/bradtraversy/devstash/blob/150484b/context/features/file-image-spec.md), [file list](https://github.com/bradtraversy/devstash/blob/150484b/context/features/file-display-spec.md), [image grid](https://github.com/bradtraversy/devstash/blob/150484b/context/features/image-display-spec.md), [collection prompts](https://github.com/bradtraversy/coding-with-ai-course-resources/blob/cb614c0/prompts/section-12-prompts.md) |
| `devstash-search.md` | 23–24 | [search and palette](https://github.com/bradtraversy/devstash/blob/150484b/context/features/global-search-spec.md) |
| `devstash-ai.md` | 25–27, 40 | [tags](https://github.com/bradtraversy/devstash/blob/150484b/context/features/ai-auto-tag-spec.md), [explain](https://github.com/bradtraversy/devstash/blob/150484b/context/features/ai-explain-spec.md), [summary and optimize prompts](https://github.com/bradtraversy/coding-with-ai-course-resources/blob/cb614c0/prompts/section-14-prompts.md) |
| `devstash-quality.md` | 28–30 | [scrollbar fix](https://github.com/bradtraversy/devstash/blob/150484b/context/fixes/dashboard-double-scrollbar.md), [Playwright flows](https://github.com/bradtraversy/coding-with-ai-course-resources/blob/cb614c0/context/features/playwright-e2e-items-spec.md), the list of UI fixes in its [history](https://github.com/bradtraversy/devstash/blob/150484b/context/current-feature.md) |

Phases 25–27 have a second note, `ai-notes.md`, with the decisions and the technical side. It doesn't come from DevStash.

Phases 31–34, 36 and 41 (CLI, packaging, release, several vaults, setup in the UI) have no match in DevStash.

## What changes for a vault

| DevStash | DevVault |
| --- | --- |
| Prisma queries, an owner check on each | Vault files. The Server Actions for items and collections already exist |
| Saving is final | Saving changes a file. It stays uncommitted until **Commit changes** |
| A delete can't be undone | A committed item can be brought back from Git. The dialog should say when it can't |
| Uploads go to Cloudflare R2 | The upload and asset routes already exist. Only the form and previews are missing |
| Collections can be favorites | Items only |
| AI is a paid feature with an hourly limit | The user's own OpenAI key, no limit, and a clear "no key" state |
| The code editor loads from a CDN | It ships with the app, so it works offline |

## What it suggests for our open decisions

Each one is still settled in its phase's spec.

| Phase | Decision | DevStash | Suggestion |
| --- | --- | --- | --- |
| 18 | Drawer and its state | shadcn `Sheet`, state in React | `Sheet`, state in the URL, so Back and refresh work |
| 19 | Does a favorite or pin change the date? | Yes | No, or "Recently updated" reorders |
| 20 | Where to edit, which editors | In the drawer; new items in a dialog. Monaco, and a text box with a `react-markdown` preview | The same |
| 23 | Search library and place | Title and first 100 characters, matched in the browser | Not enough for full text. MiniSearch on the server |
| 26 | Where a summary is saved | `description`, after the user accepts it | The same |

## The AI model

OpenAI [shut down `gpt-5-nano`](https://developers.openai.com/api/docs/deprecations) on 2026-12-11 and recommends `gpt-6-luna`. DevStash has already moved, and `project-overview.md` now names the new one. The drawer screenshot still shows the old name.

Two more lessons for phase 25: use OpenAI's Responses API, because Chat Completions gave DevStash empty answers with the old model, and ignore its `ai-integration-plan.md`, which describes a different library from the one it uses.

## New phases

Chosen on 2026-12-14. Phase numbers never change, so these get new numbers and their line sets the order.

| Phase | Placed after | What | Source |
| --- | --- | --- | --- |
| 37 — Editor Settings | 20 | Font size, tab size, word wrap and theme. To decide: saved in the vault or on this computer | [spec](https://github.com/bradtraversy/devstash/blob/150484b/context/features/editor-settings-spec.md) |
| 39 — Pagination | 22 | 25, 50 or 100 items per page | [spec](https://github.com/bradtraversy/devstash/blob/150484b/context/features/page-size-spec.md) |
| 40 — MCP Server | 34 | AI tools search and save items. Local, without tokens or accounts | [spec](https://github.com/bradtraversy/devstash/blob/150484b/context/features/mcp-server-spec.md) |

## Left out

Accounts and sign-in, payments and Pro limits, public pages and sharing, the API and its tokens, the marketing site, rate limits, the paste box on the dashboard (phase 38, dropped on 2026-12-15), and JSON, Markdown or ZIP export (the vault is already plain files in Git).

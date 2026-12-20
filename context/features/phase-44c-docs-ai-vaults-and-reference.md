# Phase 44c — Docs: AI, Vaults and Reference

## Status

Completed

## Goals

Topics 10–16 of `context/website-overview.md` § Docs topics, which finish the guide, and links from the landing page into it.

1. **AI features** (`ai`): the key in `~/.devvault/.env` and a restart; **Test connection**; each AI button (suggest tags and a summary, explain, optimize, ask); what is sent and when, up to 200 tag names, `store: false` and OpenAI's 30 days; the key never written or shown; nothing saved until accepted. With `ai-suggestions.png`, `ai-explain.png` and `ai-optimize.png`
2. **AI tools (MCP)** (`mcp`): what a tool can and can't do; its changes wait for your commit; it keeps the vault it started with; installed with `npm install -g`, not `npx`; Claude Code's line; the JSON for Claude Desktop and Cursor, the full path when `devvault` isn't found, and the Windows form, each said to be untested, as the README lists them
3. **Several vaults** (`vaults`): add, switch and forget in the CLI and in **Settings**; "Open vault" in the palette; changes stay in their vault; a missing folder; `DEVVAULT_PATH` wins. With `vaults.png`
4. **Your vault's files** (`vault-files`): the folder layout, an item's frontmatter, collections in the item, folders that aren't collections, hand-written keys kept, the vault not encrypted
5. **Settings** (`settings`): `~/.devvault/settings.json`, `~/.devvault/.env`, `.devvault/config.json`; `DEVVAULT_PATH`; the order when a value is set twice; the editor settings in the app
6. **Troubleshooting** (`troubleshooting`): the README's table of messages, each with what to do; where to open an issue, without keys
7. **Landing links**: the AI section links to `mcp` for the other AI tools' setup, and Get started to `install`, each link at least 44px high at 375px
8. **Docs**: `context/website-overview.md` updated where the guide differs from it

## Open Questions

Defaults stand unless changed at load:

- Copy the README's tables as they are? Default: yes, as Markdown tables with `remark-gfm`, because the README is the source of truth and the words should match

## Out of Scope

- README links to the site, Open Graph, sitemap, deploy and the 0.4.0 release: Phase 45
- A real call to OpenAI: the three AI shots of 43a are enough

## Notes

- Depends on: 44b
- Answer at load: README tables word for word; a cell that links in the README names the docs topic in bold instead, as the docs avoid inline links
- Constraints:
  - Facts from `README.md` § AI, § Use with AI tools, § Several vaults, § Your vault, § Settings and § When something goes wrong, checked against the code
  - Nothing from README's "Not tested yet" is claimed to work: Claude Desktop, Cursor and Windows are shown as untested setups
  - No key, no `.env` value and no real vault path on any page or in any command
  - The writing rules and coding standards of 44a
- Verification:
  - Each command and JSON block copied and checked against the README; `devvault vaults`, `use` and `forget` run on a throwaway home with `DEVVAULT_HOME` and `DEVVAULT_PATH=` set to a temp folder
  - The preview: all 16 topics in order, previous and next from the first to the last, the landing page links; 1280px, 375px with touch, keyboard only, console clean
  - `npm run verify` passes
- Deviations recorded during implementation:
  - The issue link on Troubleshooting is a 44px button (`IssueButton`), as the docs avoid inline links
  - The Windows setup is a full JSON block, built from the README's one-line form, so it can be copied whole

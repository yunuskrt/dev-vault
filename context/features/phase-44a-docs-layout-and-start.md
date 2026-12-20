# Phase 44a — Docs Layout and Getting Started

## Status

Completed

## Goals

The guide's frame, in MDX, and its first four topics: what a new user needs from install to a running app, plus the command reference. Topics follow `context/website-overview.md` § Docs topics and § Writing rules.

1. **MDX**, decided 2026-12-20:
   - `site/` gains `@next/mdx` (the version of `next`, 16.5.1), `@mdx-js/loader`, `@mdx-js/react`, `@types/mdx` and `remark-gfm`
   - `next.config.ts` wraps the config in `createMDX`, with `remark-gfm` named as a string, as Turbopack needs. `pageExtensions` stays as it is: MDX files are imported, never routes
   - `site/src/mdx-components.tsx` maps the Markdown elements to the site's look: headings, paragraphs, lists, links, inline code, tables and `strong`. A fenced block becomes a `CodeBlock`: its language from the fence, `bash` as a shell block
   - Each part used by the mapping is its own component in `components/docs/mdx/`
2. **Topics list**, `site/src/lib/docs.ts`: slug, title and a one-line description of each written topic, in the sidebar's order. It grows with each spec, so nothing links to a page not yet written
3. **Topic route**, `site/src/app/docs/[topic]/page.tsx`: pages from `generateStaticParams`, `dynamicParams = false`, the title from the list in `generateMetadata`, the content from `site/src/content/docs/<slug>.mdx`
4. **Docs layout**, `site/src/app/docs/layout.tsx`:
   - At 768px and wider, a sticky sidebar of the topics beside the page, the open one marked with `aria-current="page"`
   - Below 768px, a **Topics** button above the page opens the same list, and choosing a topic closes it
   - At the foot of each topic, links to the previous and next topic, with their titles
5. **`/docs`**: a short intro and the list of topics with their descriptions, in place of "coming soon"
6. **Install**: Node.js 22.12 or newer and Git with a name and email; `npm install -g devvault`; `npm uninstall -g devvault`, and the vault stays
7. **Set up a vault**: `devvault init` and its three choices (create, use a folder, clone); `--remote` and `--clone`; what it refuses; the setup screen when the app has no vault
8. **Start the app**: `devvault start`, `--port` and `--no-open`, the address `http://127.0.0.1:3000`, Ctrl+C to stop
9. **Commands**: every command and option, with one line each, taken from `devvault <command> --help` and the README
10. **Docs**: `context/website-overview.md` § Structure says the docs are MDX in `src/content/docs/`

## Open Questions

Defaults stand unless changed at load:

- Topic slugs? Default: short words: `install`, `setup`, `start`, `commands`, then `items`, `files`, `collections`, `search`, `git`, `remotes`, `ai`, `mcp`, `vaults`, `vault-files`, `settings`, `troubleshooting`, because they read well in a link
- A table of contents on each page? Default: no, because each page is short
- Links on headings (`rehype-slug`)? Default: no, because no page links inside another yet
- An "Edit on GitHub" link? Default: no, because it invites edits to pages that must match the code

## Out of Scope

- Topics 4–9 (44b) and 10–16 (44c)
- Search inside the docs, a light theme, a Turkish version (`website-overview.md` § Out of scope)
- README links to the docs, Open Graph and sitemap: Phase 45

## Notes

- Depends on: 43b
- Constraints:
  - Every fact from `README.md`, the CLI's `--help` and the app's code, never from memory; nothing from README's "Not tested yet"
  - Button names in bold, as the app shows them; every command, path and setting in code
  - `coding-standards.md` inside `site/`: the component template, one component per file, `@/` imports, one-line comments, no inline styles
  - `site/` never imports from the app's `src/`
  - Prettier 3 may not read MDX 3 syntax: if it breaks a file, leave `*.mdx` out of its check and record why
  - `@mdx-js/loader` names `webpack` as a peer; with Turbopack, check that the build has no warning about it
- Verification:
  - `npm run dev` in `site/` on 3200 while writing; then the preview at `http://127.0.0.1:3201/dev-vault/docs/`
  - Every topic page, the `/docs` list, previous and next, and an unknown topic gives the 404 page
  - 1280px, 375px with touch (no sideways scroll, 44px targets, the **Topics** list opens and closes), keyboard only, console clean
  - Each copy button copies the exact text; each command runs as written, on a throwaway vault with `DEVVAULT_HOME` and `DEVVAULT_PATH=` set to a temp folder
  - `npm run verify` passes

- Deviations recorded during implementation:
  - The look of headings, lists, tables and inline code comes from one `Prose` wrapper; `mdx-components.tsx` maps only `pre`, `a` and `table`, where the behaviour differs
  - Prettier 3 reads these MDX files, so `*.mdx` stays in the format check
  - Tables wrap their text instead of scrolling sideways, so no scroll area needs a tab stop at 375px
  - A multi-line shell block's copy button is named "Copy commands", not the whole text
  - `/docs` no longer links to the README, so `README_URL` left `src/lib/links.ts`

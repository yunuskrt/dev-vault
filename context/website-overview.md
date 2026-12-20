# DevVault Website

A static website that promotes DevVault and teaches how to use it. It is not the app: nothing on it reads a vault, runs Git or calls OpenAI. Built in Part 9 of `todo.md`, phases 42–45.

---

## Purpose

After one visit, a developer should understand three things clearly:

1. **AI integration:** AI tools use the vault through `devvault mcp`, and the app suggests tags and summaries, explains code, optimizes prompts and answers questions about an item
2. **Git integration:** the vault is a Git repository of Markdown files; commit, sync, conflicts and remotes are handled in the app or with one command
3. **Shell commands:** `devvault init`, `start`, `sync`, `vaults`, `use`, `forget` and `mcp`

The other features are described too, with less room: item types, collections, search, the command palette, editors, files and images, several vaults, local-only privacy.

## Audience

Developers who keep snippets, prompts and commands in many places, and who use AI tools such as Claude Code or Cursor. They know Git and the terminal. They want to see what it does, then install it in a minute.

---

## Decisions

Made on 2026-12-19:

| Topic | Decision | Why |
| --- | --- | --- |
| Place | `site/` in this repository, with its own `package.json` | No second repository; the npm package lists its files, so `site/` never ships in it |
| Stack | Next.js with `output: 'export'`, React 19, Tailwind 4, TypeScript strict | The app's stack, so its look carries over with the least work |
| Hosting | GitHub Pages, deployed by a GitHub Actions workflow | Free, no other account, fits a front-end-only site. URL: `https://yunuskrt.github.io/dev-vault/`, so the site needs `basePath: '/dev-vault'` |
| Visuals | Real screenshots of the app, plus small coded mock-ups where motion or detail helps, such as a terminal or an MCP exchange | Screenshots are honest; coded parts stay sharp |
| Theme | Dark only | The app's default; one set of screenshots |
| Launch | Together with release 0.4.0 | Every command on the site works for people who install from npm |
| Language | English only | Like the README |

## Pages

| Route | What it is |
| --- | --- |
| `/` | The landing page |
| `/docs` and `/docs/<topic>` | The guide, one short page per topic, with a sidebar |
| 404 | Not found, with links home and to the docs |

### Landing page, in order

1. **Hero:** one line on what DevVault is, the install command with a copy button, links to the docs and GitHub, a screenshot of the dashboard
2. **AI:** the biggest section. MCP first: an AI tool searching and saving items, with the one-line setup and a link to the docs for the other AI tools. Then the in-app features: suggest tags, summary, explain code, optimize a prompt, ask about an item. Then the trust points: your own key, sent only when you click, nothing saved until you accept, MCP changes wait for your commit
3. **Git:** your vault is a plain Git repository of Markdown; commit and sync in the app, keep mine or theirs on a conflict, add or change a remote, clone on another computer, optional auto-commit
4. **Shell commands:** a terminal with real output, and every command with a line on what it does
5. **Everything else:** a grid of the other features, with the seven item types in their colours
6. **Local and private:** runs on `127.0.0.1`, no account, no database, no usage data
7. **Get started:** the install steps again and a link to the docs' Install topic

### Docs topics

Each topic is one page. Order of the sidebar:

1. Install: Node.js and Git needed, `npm install -g devvault`, uninstall
2. Set up a vault: `devvault init` (create, use a folder, clone), or the setup screen
3. Start the app: `devvault start`, its options, the address
4. Items: the seven types, create, edit, delete, favorite, pin, copy
5. Files and images: upload, import many, download
6. Collections: create, edit, delete, add items to them
7. Search and the palette: the header search, Ctrl+K / ⌘K
8. Git and sync: commit, sync, conflicts, auto-commit
9. Remotes: add, change or remove one; use the vault on another computer
10. AI features: the key in `~/.devvault/.env`, each AI button, what is sent
11. AI tools (MCP): Claude Code, Claude Desktop, Cursor and Windows setup, what a tool can and can't do
12. Several vaults: add, switch, forget, in the CLI and the app
13. Your vault's files: the folder layout and an item's frontmatter
14. Settings: the settings files, `DEVVAULT_PATH`, the editor settings
15. Commands: a reference of every command and option
16. Troubleshooting: the README's table of messages

### Writing rules

- Short, plain sentences, one idea each. A step is one action
- Every command, path, setting or piece of code is in a code block or inline code. Every code block has a copy button
- Code blocks name their language: `bash`, `json`, `markdown`, `text`
- Name buttons as the app shows them, in bold: **Sync**, **Add a vault**
- `README.md` and the app's code are the source of truth for facts. Check each claim against them, never against memory
- No numbers that weren't measured, no testimonials, no claims about what isn't tested (the README's "Not tested yet" list)

---

## Design

The site looks like the app. Take the values from the app's files, not from memory:

- **Colours:** the `.dark` set in `src/app/globals.css`, copied into `site/` with a comment naming the source. Background `oklch(0.16 0 0)`, cards `oklch(0.202 0 0)`, primary green `oklch(0.79 0.15 163)`, borders at 10% white
- **Item type colours and icons:** `src/lib/item-types.ts` (snippet blue, prompt purple, command orange, note yellow, file grey, image pink, URL green), with the same lucide icons
- **Type:** Geist and Geist Mono through `next/font`, self-hosted at build time
- **Shape:** radius `0.625rem` and its steps, the app's card, button and badge styles (shadcn), the same spacing scale
- **Feel:** minimal and developer-like, as the app is (Notion, Linear, Raycast)
- **Every page** works at 375px with touch, at 1280px, and with the keyboard only; text keeps 4.5:1 contrast

Screenshots come from the app running on a seeded throwaway vault, never the user's own vault. `Screenshot` can show one part of a shot, such as the item drawer or a dialog, so its text reads at about the app's size. `npm run site:screenshots` at the root takes them: `playwright.shots.config.ts` runs `site-shots/landing.shots.ts` on the e2e fixtures, at 1280×800 and twice the pixels, and writes `site/src/assets/screenshots/`. The three AI shots use real OpenAI answers and run only with `OPENAI_API_KEY` set in the shell. The same script takes `opengraph-image.png`, the dashboard at 1200×630, which a shared link shows.

## Metadata

- Every page has its own title and description, and the same for a shared link: Open Graph and a large X card, with the dashboard image. `site/src/lib/metadata.ts` builds them
- `site/src/app/sitemap.ts` lists the home page, `/docs/` and every topic, with full addresses
- No `robots.txt`: crawlers read it only at the domain's root, which a project's Pages site doesn't serve
- Findings: `context/docs/code-notes.md` § The website's metadata

## Structure

```text
site/
├── package.json        own dependencies and scripts
├── next.config.ts      output: 'export', basePath, unoptimized images
├── eslint.config.mjs   the app's rules, with its comment rule from ../eslint-rules
├── scripts/preview.ts  serves out/ under /dev-vault/, as GitHub Pages does
└── src/
    ├── app/            the landing page, /docs, not-found, icon.svg, sitemap.ts
    ├── assets/         screenshots/, imported, so next/image adds the base path; the shared image among them
    ├── components/     code/ (CopyButton, CodeBlock), showcase/ (Section, Terminal, Screenshot, PointList), landing/ (one file per section), docs/ (sidebar, Topics menu, previous and next, Prose, MDX parts, the item types' table, the issue button), layout/, icons/, ui/ copied from the app
    ├── lib/            fonts, links and the site's address, cn, the item types' icons and colours, the docs topics, the pages' metadata
    ├── types/          shared types; images.d.ts, so image imports type-check before a build
    ├── content/docs/   one MDX file per topic; src/lib/docs.ts lists them in order
    └── mdx-components.tsx  fences become a CodeBlock, links get the base path
```

The app's `coding-standards.md` applies inside `site/`: the component template, one component per file, `@/` imports (pointing at `site/src/`), one-line comments, no inline styles.

## Build, checks and deploy

- `site/` builds on its own: `npm run check` there runs typecheck, lint, format check and the build
- Ports: `npm run dev` on 3200, `npm run preview` on 3201, both under `/dev-vault/`
- The root tools skip `site/`: root `tsconfig.json`, ESLint, Prettier and the app's fingerprint exclude it
- `npm run verify` at the root checks the app, then runs `npm run check` in `site/`, each with its own fingerprint; the site's also covers `eslint-rules/` (`context/docs/code-notes.md` § Skipping the checks). It needs `npm ci` in `site/` first
- The site never imports from the app's `src/`. What it shares, it copies
- `.github/workflows/site.yml` checks `site/` on a pull request or a push that changes it, or `eslint-rules/`. It deploys `site/out` with GitHub's Pages actions on a push to `main` that changes them, or when run by hand (`workflow_dispatch`); a pull request only checks
- Live since release 0.4.0, at `https://yunuskrt.github.io/dev-vault/`. Pages is on in the repository settings (Source: GitHub Actions); `package.json`'s `homepage` and the README link to the site

## Out of scope

- Any app feature in the browser, a demo vault or a hosted version
- Accounts, analytics, cookies, a newsletter, a blog
- A light theme, a Turkish version, search inside the docs
- A custom domain (possible later, without changing the site)

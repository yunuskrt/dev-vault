# Phase 43b — Landing Sections

## Status

Completed

## Goals

The landing page at `/`, in the order of `context/website-overview.md` § Landing page. After one visit, a reader understands the AI integration, the Git integration and the shell commands. Built from the parts and screenshots of Phase 43a.

1. **`showcase/Section.tsx`**: a section with an `id` for links, a short label, a heading, a lead sentence and its content. Each section is a landmark named by its heading
2. **Hero**: "Your developer knowledge, versioned", one line on what DevVault is, the install command in a `CodeBlock`, **Read the docs** and **GitHub** buttons, and `dashboard.png`
3. **AI**, the largest section:
   - **AI tools use your vault** first: a static, coded panel where an AI tool searches the vault and saves a snippet with the real tool names (`search_items`, `get_item`, `create_item`), under a generic "AI tool" title that looks like no real product. Then the one-line Claude Code setup in a `CodeBlock`, and a line that Claude Desktop and Cursor work too
   - The in-app features with their screenshots: suggest tags and a summary, explain code, optimize a prompt, ask about an item
   - The trust points: your own key, sent only when you click, nothing saved until you accept, and an AI tool's changes wait for your commit
4. **Git**: the vault is a Git repository of Markdown files; **Commit** and **Sync** in the app or `devvault sync`; keep mine or theirs on a conflict; add, change or remove a remote; clone on another computer; optional auto-commit. With `git-changes.png`, `git-conflict.png` and a short item file in a `CodeBlock` (`markdown`)
5. **Shell commands**: a `Terminal` with `devvault init`, `start`, `sync`, `vaults` and `use`, their output copied from a real run on a throwaway vault, and a one-line list of every command with what it does, `mcp` and `forget` included
6. **Everything else**: a grid of short cards: the seven item types in their colours and icons from `src/lib/item-types.ts`, collections, search, the command palette (`palette.png`), editors, files and images, several vaults (`vaults.png`)
7. **Local and private**: runs on `127.0.0.1`, no account, no database, no usage data, goes online only for your Git host and AI when you use it
8. **Get started**: the three commands to install, set up and start, each copiable, and links to the docs and GitHub
9. **Header**: at 640px and wider, links to the AI, Git and Commands sections before **Docs**. Below 640px, only **Docs** and GitHub, as now
10. **Docs**: `context/website-overview.md` updated where the page differs from it

## Open Questions

Defaults stand unless changed at load:

- Open a screenshot larger on click? Default: no, because the 2× images are sharp at their shown size, and a dialog adds code for little
- Where do the section links go below 640px? Default: nowhere: the page is one scroll and **Docs** stays
- Show the version number? Default: no, as it changes with each release; the GitHub and npm links show it

## Out of Scope

- Docs pages: Phase 44
- Open Graph image, sitemap and README links: Phase 45
- Motion of any kind (decided 2026-12-20)

## Notes

- Depends on: Phase 43a
- Constraints:
  - Every claim is checked against `README.md` and the app's code, never memory. Nothing from the README's "Not tested yet" list is claimed. No numbers that weren't measured, no testimonials
  - Commands and button names are written as the app shows them. Every command is copiable
  - The MCP panel is clearly a drawing, with the real tool names, and imitates no product's interface
  - Short sentences, as in `context/website-overview.md` § Writing rules
  - `coding-standards.md` inside `site/`: one component per file, parts in a subfolder named after their parent
- Verification:
  - Preview at `http://127.0.0.1:3201/dev-vault/`: every section, in order; each header link scrolls to its section and moves the focus there
  - 375px with touch: no sideways scroll, every target 44px, images fit. 1280px. Keyboard only. Console clean
  - Each screenshot loads under `/dev-vault/`, has alt text, and only the hero is not lazy
  - Every command on the page matches the README and runs as written
  - `npm run verify` passes, the app and the website

- Deviations recorded during implementation:
  - Claude Desktop and Cursor take a few lines of JSON, shown in the docs, and are said not to be tested yet: the README lists them as untested
  - Terminal output is from a real run on a throwaway vault, with the home folder as `~`, port 3000 and `<address>` in place of the run's port and local remote
  - `Screenshot` gained `crop`, five fixed regions of the 1280×800 shot, so the drawers, the conflict dialog, the palette and the vaults list read at about the app's size
  - Header links use `SectionLink` and the page `HashFocus` (client): Next's `Link` scrolls to a section but leaves the focus on the link
  - `Terminal` wraps long commands and output instead of scrolling, so its copy buttons stay in view at 375px
  - No inline docs link in the AI section: it was 31×18 at 375px; **Docs** stays in the header
  - `GitHubIcon` moved to `components/icons/`, as the hero and Get started use it too

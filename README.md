# DevVault

A Git-native developer knowledge hub for snippets, prompts, notes, commands,
links, files and images. The vault is a directory of Markdown files in a Git
repository you own — there is no database.

## Getting started

### 1. Set up a vault

Your vault is a *separate* Git repository, not part of the app's source tree.
One command sets it up on each computer:

```bash
npm run devvault -- init
```

`npm run devvault -- <command>` runs a command from this source folder. Where
DevVault is installed with npm, the same command is `devvault <command>`.

It asks whether to create a new vault, use a folder on this computer, or clone
the vault from a Git address. With arguments it asks nothing:

```bash
npm run devvault -- init ~/devvault                      # create, or connect
npm run devvault -- init ~/devvault --remote <address>   # and sync with it
npm run devvault -- init ~/devvault --clone <address>    # from another computer
```

- It needs Git, with your name and email set.
- `--remote` takes an **empty** repository, which you make on your Git host
  first. Then click **Sync** in DevVault to push the vault.
- It never deletes or overwrites a file, and it refuses a folder that holds
  something else, such as a code project.
- The path is saved in `~/.devvault/settings.json` on this computer. Run the
  command again to change to another vault.

**`DEVVAULT_PATH`** wins over the saved path. You only need it to use another
vault for a while, or for the sample vault below. Set it in your shell, in
`~/.devvault/.env` (next to `settings.json`), or, in this source folder, in
`.env.local` in the project root (it is gitignored). The shell wins over
`.env.local`, and `.env.local` wins over `~/.devvault/.env`:

```bash
DEVVAULT_PATH=~/devvault
```

A leading `~/` is expanded. Any other value must be an absolute path, and the
directory must exist. Without either path, DevVault shows a setup screen rather
than guessing.

### 2. Sample items (optional)

A new vault is empty. To try DevVault with sample items, seed a vault of its
own:

```bash
mkdir -p ~/devvault-sample
DEVVAULT_PATH=~/devvault-sample npm run seed              # refuses if it has content
DEVVAULT_PATH=~/devvault-sample npm run seed -- --force   # overwrites it
```

This writes 12 items across `snippets/`, `prompts/`, `notes/`, `commands/`,
`links/`, `files/` and `images/`, plus 6 files under `collections/`, as real
Markdown with YAML frontmatter. It creates no Git repository and makes no
commits. Start DevVault with the same `DEVVAULT_PATH` to open it.

### 3. Run it

```bash
npm run dev     # http://localhost:3000
npm run build
npm run start
npm run devvault -- start   # the built app, opened in your browser
npm run devvault -- sync    # commit, pull and push, as Sync in the app does
npm test        # vitest
npm run lint    # eslint
npm run format  # prettier
npm run check   # typecheck, lint, format check, tests and build
npm run verify  # check, then the end-to-end tests below
```

The end-to-end tests use the built app in a real browser. Each test gets a
vault of its own in the temp folder, so yours is never touched:

```bash
npx playwright install chromium   # once
npm run test:e2e                  # builds the app, then runs the tests
npm run test:e2e:slow             # the AI timeout, which takes two minutes
npx playwright show-report        # after a failure
```

### 4. AI (optional)

AI features use OpenAI's `gpt-6-luna` with your own key. Everything else works
without one. Add the key to `~/.devvault/.env`, or, in this source folder, to
`.env.local`:

```bash
OPENAI_API_KEY=sk-...
```

- Restart DevVault after changing it.
- A key set in your terminal (for example in your shell profile) wins over
  both files, and `.env.local` wins over `~/.devvault/.env`. A new key in a
  file changes nothing while an old one is still set before it.
- DevVault never writes the key and never stores it in your vault.
- An item's text is sent to OpenAI only when you click an AI button, with
  `store: false`: it isn't kept in your account's logs, but OpenAI may hold it
  for up to 30 days to check for abuse.

**Settings → AI** shows whether a key is set, and **Test connection** sends one
tiny request to check it.

DevVault needs Node.js 22.12 or newer, as its command-line library does.

## Vault layout

```text
~/devvault/
├── .devvault/config.json    # committed: schemaVersion, name, settings
├── collections/             # one file per collection
├── snippets/  prompts/  notes/  commands/  links/
├── files/                   # asset + <filename>.md sidecar
├── images/                  # asset + <filename>.md sidecar
└── .gitignore
```

Every text item is Markdown with frontmatter — metadata in the block, content in
the body, so a snippet reads as a code block when viewed on GitHub:

```markdown
---
id: use-debounce-hook
title: useDebounce hook
type: snippet
collections: [react-patterns]
tags: [react, hooks, typescript]
language: typescript
favorite: true
createdAt: 2026-05-14T09:20:00Z
updatedAt: 2026-08-01T16:05:00Z
---

export function useDebounce<T>(value: T, delay = 300): T { … }
```

Nesting inside a type directory (`snippets/react/…`) is yours to organise as you
like — a folder is *not* a collection. Collections are the many-to-many
mechanism, stored as `collections:` on the item itself so that membership
travels inside the item's own file.

Design notes: [`context/docs/git-vault-architecture.md`](context/docs/git-vault-architecture.md).

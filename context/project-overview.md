## DevVault Project Specifications

🚀 **Git-native Developer Knowledge Hub** for code snippets, AI prompts, notes, commands, links, files & images.

---

## 📌 Problem (Core Idea)

Developers keep their essentials scattered:

- Code snippets in VS Code or Notion
- AI prompts in chats
- Context files buried in projects
- Useful links in bookmarks
- Docs in random folders
- Commands in .txt files
- Images and files in random directories
- Personal knowledge across multiple computers

This creates **context switching, lost knowledge** and **inconsistent workflows**.

➡️ **DevVault provides ONE searchable developer knowledge hub backed by a Git repository, keeping the user's data portable, versioned and synchronized.**

---

## 🧑‍💻 Users

| Persona                    | Needs                                     |
| -------------------------- | ----------------------------------------- |
| Everyday Developer         | Quick access to snippets, commands, links |
| AI‑First Developer         | Store prompts, workflows, contexts        |
| Content Creator / Educator | Save course notes, reusable code          |
| Full‑Stack Builder         | Patterns, boilerplates, API references    |

---

## ✨ Core Features

### A) Items & System Item Types

Items can belong to one of the following built‑in types:

- Snippet
- Prompt
- Note
- Command
- File
- Image
- URL

Items are stored as files in the user's Git repository.

### B) Collections

Organize items—mixed item types allowed.

Examples:

- React Patterns
- Context Files
- Python Snippets

Collections are metadata files in the repository, not a centralized database.

### C) Search

Full‑text search across:

- Content
- Tags
- Titles
- Types

Search operates on the local Git repository.

### D) Git Synchronization

- Git repository is the source of truth
- Local-first storage
- Commit changes from DevVault
- Pull and push changes
- Access the same vault from multiple computers
- GitHub / GitLab / other Git remotes can be used for synchronization

### E) Additional Features

- Favorites & pinned items
- Recently used
- Import from files
- Markdown editor for text items
- File and image attachments
- Export through the Git repository itself
- Dark mode (default)
- CLI tool for setup and application management
- Several vaults on one computer: add, switch and forget them in the CLI and the app

### F) AI Superpowers

- Auto-tagging
- AI summaries
- Explain Code
- Prompt optimization

> AI powered by **OpenAI gpt-6-luna**

---

## 🗄️ Data Model (Git-Based)

> DevVault does not require Prisma or a traditional database. The Git repository is the source of truth and stores notes, metadata, files and images.

A typical vault may look like:

```text
my-devvault/
├── .devvault/
│   └── config.json
├── collections/
│   └── devops-commands.md
├── commands/
├── notes/
│   ├── docker-networking.md
│   └── mongodb-indexes.md
├── prompts/
│   └── code-review.md
├── snippets/
│   ├── python/
│   └── typescript/
├── links/
├── images/
└── files/
```

Text-based items can use Markdown with frontmatter:

```yaml
---
id: abc123
title: Docker Networking
type: note
tags:
  - docker
  - networking
createdAt: 2026-08-01T12:00:00Z
updatedAt: 2026-08-01T12:00:00Z
---
```

A collection is one Markdown file in `collections/`. An item lists its collections in its own frontmatter (`collections: [devops-commands]`) and may belong to several or none. A folder inside a type directory is not a collection.

An image or file item is the asset plus a sidecar, `<filename>.md`, holding its frontmatter.

Full design: `context/docs/git-vault-architecture.md`.

No `User`, `Item`, `Tag`, or `Collection` database models are required for the local-first MVP.

---

## 🧱 Tech Stack

| Category    | Choice                                       |
| ----------- | -------------------------------------------- |
| Framework   | **Next.js (React 19)**                       |
| Language    | TypeScript                                   |
| Database    | **None — Git repository as source of truth** |
| Data Format | Markdown + YAML frontmatter                  |
| Git         | simple-git (wraps the system `git` binary)   |
| CLI         | Node.js + Commander.js                       |
| Search      | MiniSearch                                   |
| CSS/UI      | Tailwind CSS v4 + ShadCN                     |
| Editor      | Text box with a Markdown preview             |
| Code Editor | CodeMirror 6, loaded when a form opens       |
| AI          | OpenAI gpt-6-luna                            |
| Deployment  | npm package: CLI + local app                 |
| Monitoring  | Sentry (later, optional)                     |

---

## 🎨 UI / UX

- Dark mode first
- Minimal, developer‑friendly UI
- Syntax highlighting for code
- Inspired by **Notion, Linear, Raycast**

### Layout

- **Collapsible sidebar** with filters & collections
- Main grid/list workspace
- Item editor in the side drawer
- Git synchronization status
- Search / command palette

### Responsive

- Mobile drawer for sidebar
- Touch‑optimized icons and buttons

---

## 🔌 API Architecture

```mermaid
graph TD;
  Client <--> Next.API
  Next.API --> Filesystem[(Local Git Repository)]
  Next.API --> Git[Git Remote]
  Next.API --> OpenAI
```

The Next.js application reads and writes directly to the configured local vault.

Git operations handle:

- Add / update / delete files
- Commit changes
- Pull changes
- Push changes
- Detect synchronization conflicts

---

## 🔐 Auth Flow

```mermaid
flowchart LR
  User --> CLI
  CLI --> LocalVault
  LocalVault --> DevVaultUI
```

Authentication is **not required for the local-first MVP**.

The user owns and controls the Git repository. Access to private remote repositories is handled by the user's existing Git authentication mechanism (SSH keys, credential manager, or provider authentication).

Future hosted/team features may introduce application-level authentication.

---

## 🧠 AI Feature Flow

```mermaid
flowchart TD
  ItemContent --> API
  API --> OpenAI
  OpenAI --> Suggestions{{Tags / Summary / Explain Code}}
  Suggestions --> UI_Update
```

---

## 📦 Distribution

DevVault runs on the user's own machine, next to their vault and their Git credentials. It is published as one npm package holding the CLI and the built app:

- `devvault init` creates or connects a vault
- `devvault start` runs the app against it
- `devvault sync` commits, pulls and pushes
- `devvault vaults`, `use` and `forget` list the vaults of this computer, switch to another and take one off the list
- `devvault mcp` lets AI tools on the same computer use the open vault

There is no hosted version, so there are no accounts and no paid tier. AI features use the user's own OpenAI key and are optional: everything else works without one.

---

## 🌐 Website

A static site in `site/` promotes DevVault and holds a short guide, with the app's look. It is front-end only and runs no app feature. It is live on GitHub Pages since release 0.4.0, at `https://yunuskrt.github.io/dev-vault/`, and deploys on each push to `main` that changes it. Full plan: `context/website-overview.md`.

---

## 🧭 Roadmap

The ordered build phases, with what is done, are in `context/todo.md`.

---

🏗️ **DevVault — Your developer knowledge, versioned.**

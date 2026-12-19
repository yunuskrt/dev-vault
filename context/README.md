# Context

The files the AI works from. `CLAUDE.md` loads the first group into every session, along with `AGENTS.md` from the repo root. Everything else is read on demand by `/todo`, `/feature` and `/research`, so it costs nothing until it is needed.

Loaded on startup:

- `project-overview.md` - What DevVault is: features, data model, tech stack, UI/UX, distribution
- `coding-standards.md` - Code conventions, patterns and rules
- `ai-interaction.md` - Workflow, testing safety, branching and commit rules
- `current-feature.md` - The feature being worked on, plus one line for each completed one

Read on demand:

- `website-overview.md` - The promotion website in `site/`: purpose, pages, design, deploy. Read for Part 9
- `todo.md` - Ordered build phases, known gaps and open decisions. Used with `/todo`
- `features/` - One spec per feature, or several for a big phase. New ones are named `phase-<NN><letter>-<title>.md`; older names are kept
- `fixes/` - Specs for bug fixes and corrections outside the phases, same shape as `features/`
- `docs/` - Reference documents:
  - `workflow-guide.md` - How the spec-driven workflow works and what changed to set it up
  - `git-vault-architecture.md` - Design of the vault format and the Git layer
  - `git-vault-notes.md` - Measured Git behaviour the code relies on
  - `code-notes.md` - Other findings the code relies on: Next.js, Radix, paths, slugs
  - `ai-notes.md` - Decisions, design and measured SDK behaviour for the AI phases 25-27, read by `/todo spec`
  - `devstash-plan.md` - How a similar app is used as a reference for phases 18-40
  - `devstash-items.md`, `devstash-search.md`, `devstash-ai.md`, `devstash-quality.md` - The notes from it, read by `/todo spec`
  - `feature-history.md` - Full history entries for phases 01-14
  - `*-manual-testing.md` - Guides written by `/feature manual`
- `research/` - Prompt files for `/research`, which writes its results to `docs/`
- `screenshots/` - UI references

# Skills

Custom slash commands for this project. Each has its own folder with a `SKILL.md`.

- `todo/` - Build phases in `context/todo.md`: current phase, spec writing, remaining work, marking done, reordering
- `feature/` - One feature from spec to merge: load, start, test, review, manual, explain, complete
- `research/` - Writes documentation into `context/docs/` from a prompt file in `context/research/`
- `cleanup/` - Housekeeping: unused imports, long comments, stale TODOs, orphaned files, outdated context
- `list-components/` - Lists React component files with descriptions

Workflow per phase: `/todo current` → `/todo spec` → `/feature load <spec>` → `/feature start` → `/feature test` → `/feature review` → `/todo done` → `/feature complete`.

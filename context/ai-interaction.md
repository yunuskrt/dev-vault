# AI Interaction Guidelines

## Communication

- Be concise and direct
- Explain non-obvious decisions briefly
- Ask before large refactors or architectural changes
- Don't add features not in the project spec
- Never delete files without clarification

### Questions in English and Turkish

Every question to the user is given in both languages, English first: the question and all of its options. This covers `AskUserQuestion`, questions asked in a reply, and a spec's open questions when they are shown at `/feature load`.

With `AskUserQuestion`:

- **Question:** the English text, then the Turkish text on a new line
- **Option label:** `English / Türkçe`, e.g. `Local only / Sadece yerel`. `(Recommended)` goes at the end
- **Option description:** the English sentence, then the Turkish one
- **Header:** English only, as it is limited to 12 characters

Write natural Turkish, not word for word. Keep code, paths, commands and common developer terms (spec, branch, commit, drawer) in English. Both versions say the same thing, with the same options in the same order.

Only questions are bilingual. Files, specs, code, commits and normal replies stay in English.

## Workflow

Per phase in @context/todo.md:

`/todo current` → `/todo spec` → `/feature load <spec>` → `/feature start` → `/feature test` → `/feature review` → `/todo done` → `/feature complete`

A fix or a feature outside the phases skips the `/todo` steps and starts at `/feature load`. If a phase has several specs, repeat the `/feature` steps for each; `/todo done` closes the phase after the last one.

This is the common workflow for every feature and fix:

1. **Document** - Document the feature in @context/current-feature.md
2. **Branch** - Create a new branch for the feature or fix
3. **Implement** - Implement the feature or fix described in @context/current-feature.md
4. **Test** - Verify it actually works, then run the checks and fix any errors:
   - Open the affected pages in the browser (Playwright MCP): the happy path, empty, loading and error states, and the console free of errors
   - Unit tests for new logic (`/feature test`)
   - `npm run verify`: `npm run check` (typecheck, lint, format check, tests, build), then the end-to-end tests (the main flows in Chromium, on throwaway vaults)
5. **Iterate** - Iterate and change things if needed
6. **Commit** - Only after `npm run verify` passes and everything works
7. **Merge** - Merge to main
8. **Delete Branch** - Delete the branch after merge
9. **Review** - Review AI-generated code periodically and on demand
10. Mark as completed in @context/current-feature.md and add to History

Do NOT commit without permission, and never while `npm run verify` fails. Fix the issues first. Running `/feature complete` is that permission.

### Fast Checks

- **While building:** typecheck, lint and the tests that the change can reach (`npx vitest run --changed main`)
- **Before a review, after its fixes and before a commit:** `npm run verify`. It skips the checks only when the same code, packages, Node and Git have already passed every one of them. Markdown and `.claude/` don't count as code (`context/docs/code-notes.md` § Skipping the checks)
- **Every script that drives a terminal, a browser or a server has a time limit:** start it with `timeout 60 …`, or longer if it needs it, and let each wait inside it fail with a message. A script that hangs must cost seconds, not minutes

### The User's Vault Is Not Test Data

`.env.local` points at the user's real vault. Reading it is fine. **Anything that writes, commits or syncs is tested on a throwaway vault**, never on theirs:

```bash
mkdir -p <temp>/vault
DEVVAULT_PATH=<temp>/vault npm run seed
npm run build
DEVVAULT_PATH=<temp>/vault npx next start -p 3100
```

This runs beside the user's own `npm run dev` on port 3000 without touching it. A change after the build needs a new build. For Git work, run `git init` in the temp vault, and use a local bare repository as its remote.

Anything that sets up a vault also needs `DEVVAULT_HOME=<temp>/home`. Without it, the setup changes `~/.devvault/settings.json`, and with it the vault that the user's app opens.

### Specs Track Reality

A spec is a record of what was built, not only a plan for it. **When implementation, review or testing departs from the spec, update the spec file in `context/features/` or `context/fixes/` in the same turn**, and `current-feature.md` while it holds that spec.

This covers:

- A goal met by a different mechanism than written
- A goal dropped, deferred or added
- A dependency or tool swapped for another, and why
- A tuned value the spec asked to have recorded
- Two constraints that conflicted, and which one won

Record it as a short bullet under `## Notes`, headed **Deviations recorded during implementation**: what changed, and the reason, in one line. Leave the original goal as written, so the gap between intent and outcome stays visible.

### History

`## History` in `current-feature.md` loads into every session, so each entry is one line of at most 75 characters: `- 18a Item Drawer: read-only sheet, five content views, URL state.` A fix starts with `Fix`. Detail belongs in the spec. The long entries for phases 01–14 are in `context/docs/feature-history.md`.

## Branching

We will create a new branch for every feature/fix. Name it **feature/[feature]** or **fix/[fix]**. `/feature complete` deletes the branch after merging; otherwise ask first.

## Commits

- Ask before committing (don't auto-commit)
- Use conventional commit messages (feat:, fix:, chore:, etc.)
- Keep commits focused (one feature/fix per commit)
- Never mention Claude in a commit message: no "Generated with", no "Co-authored-by"

## When Stuck

- If something isn't working after 2-3 attempts, stop and explain the issue
- Don't keep trying random fixes
- Ask for clarification if requirements are unclear
- If you are unsure about any decision, use `AskUserQuestion`, in both languages

## Code Changes

- Make minimal changes to accomplish the task
- Don't refactor unrelated code unless asked
- Don't add "nice to have" features
- Preserve existing patterns in the codebase

## Code Review

Review AI-generated code periodically, especially for:

- Security (input validation, vault path checks, nothing server-only in the browser)
- Performance (unnecessary re-renders, repeated vault reads)
- Logic errors (edge cases)
- Patterns (matches existing codebase?)

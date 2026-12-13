# Workflow Guide

How DevVault is built from here on, what changed to set that up, and what is still open to discuss. Set up on 2026-12-13.

## The loop

| Step | Command | What you get |
| --- | --- | --- |
| 1 | `/todo current` | The next phase, its known gaps and the next command |
| 2 | `/todo spec` | One or more spec files in `context/features/`, with open questions |
| 3 | `/feature load <spec>` | The spec in `current-feature.md`, questions settled |
| 4 | `/feature start` | A branch and the implementation |
| 5 | `/feature test` | Browser checks, unit tests, `npm run check` |
| 6 | `/feature review` | A verdict against the goals |
| 7 | `/todo done` | The phase ticked in `todo.md` |
| 8 | `/feature complete` | Commit, merge, push, one history line |

- **You decide at two points:** the open questions in step 3, and the verdict in step 6.
- **A phase with several specs** repeats steps 3 to 8 for each. Until the last one, `/todo done` marks the phase 🟡 instead of ticking it.
- **A fix** skips the `/todo` steps. Put its spec in `context/fixes/`, or describe it: `/feature load the copy button fails on empty files`.
- **To change the order,** run `/todo list 23`. Phase numbers never change.
- **Questions come in English and Turkish,** options included. Everything else stays in English.
- **Nothing is committed** before `/feature complete`.

## What changed

### Context files

| File | Change |
| --- | --- |
| `CLAUDE.md` | Right project name (it said DevStash), all commands, and the rules that matter most |
| `context/todo.md` | Rewritten as 36 one-line phases, 14 done. Gaps and open decisions sit in one table by phase |
| `context/current-feature.md` | From 127 KB to about 2 KB. It loads in every session, so this frees a lot of room |
| `context/ai-interaction.md` | The workflow above, bilingual questions, safe testing, and "specs track reality" |
| `context/coding-standards.md` | New rules for imports, comments, one component per file, and testing |
| `context/project-overview.md` | Says how DevVault ships (npm). The old roadmap and "in planning" status are gone |
| `context/docs/` | New home for reference docs. `git-vault-architecture.md` moved here from `docs/` |
| `context/docs/feature-history.md` | The old long history, word for word apart from that one moved path |
| `context/fixes/`, `context/research/` | New folders that the skills already expected |

### Skills

| Skill | Change |
| --- | --- |
| `/todo` | New: `current`, `spec`, `remaining`, `done`, `list` |
| `/feature` | `test` now covers the browser and all checks. `complete` runs the checks first and makes one commit. `manual` is new |
| `/cleanup`, `/research` | Rewritten for this project. They mentioned a database it doesn't have |
| `/list-components` | Unchanged |

### Agents

| Agent | Change |
| --- | --- |
| `convention-auditor` | New. Checks the house rules and plans the fixes. Useful for phase 17 |
| `ui-reviewer` | Its browser tools were misspelled, so it may never have had them. Told not to write to your vault |
| `code-scanner` | Looks for this app's real risks: unsafe paths, Git options from user input, leaks to the browser |
| `refactor-scanner` | Its instructions stopped mid-sentence. Completed |

### Code

Only `package.json`: new `typecheck` and `check` scripts. `npm run check` runs the typecheck, the tests and the build. ESLint and Prettier are not installed, so lint and format checks join it in phase 15.

## Decided

| Question | Answer |
| --- | --- |
| What does "deploy" mean? | An npm package with the CLI and the app. No hosted version |
| Comment length | One line of at most 75 characters. Old comments are trimmed in phase 17, after the Git findings in them are saved to a doc |
| History | One line per feature. Old entries archived |

## What the check of the project found

- The code is healthy: all 536 tests, the typecheck and the build pass.
- 8 production packages have security advisories, 3 of them critical. Hence phase 16, early.
- Two "known gaps" in the old notes were already gone: the inert Pinned and Recent rows in the sidebar no longer exist. The new table lists only gaps that are still there.
- The dashboard cards, long listed as never checked by eye, look right at 1280px and 375px. Other pages and states are left for phase 29.

## Open to discuss

None of these block phase 15.

1. **Groundwork first, or features first?** Phases 15 to 17 change nothing you can see. Doing them first means new code is linted from the start. Phase 17 could wait; run `/todo list 18` after phase 16 to skip ahead.
2. **The OpenAI key.** With no hosted version, each user brings their own key and AI is optional. This follows from the npm decision, so say so if you expected something else.
3. **AI before release?** Search, editing and the CLI make a complete first version. Releasing before phases 25 to 27 would be quicker.
4. **Item history and multiple vaults** are placed after release, as in the old list.
5. **Permissions and alerts.** `.claude/settings.json` was left alone. It could allow more browser tools for fewer prompts, play a sound when Claude finishes, and drop its broad read access to your whole home folder.
6. **A pull request per feature?** `/feature complete` merges to main directly. Once CI exists (phase 34), pull requests would let it check each change first.

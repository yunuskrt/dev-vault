# Phase 17b — Comments in the Vault and Git Code

## Status

Completed

## Goals

- Write the rule `devvault/short-comments` in `eslint-rules/short-comments.mjs` and use it in `eslint.config.mjs`. It reports:
  - A block comment, unless it is a one-line `{/* ... */}` in JSX
  - A comment longer than 75 characters
  - A second `//` line straight after another: one line is the limit
  - It skips `eslint-disable`, `@ts-expect-error` and `prettier-ignore`
- Turn it on for the folders cleaned here. 17c turns it on everywhere
- Bring the comments in these folders to the rule, tests included, in this order:
  1. `src/lib/git/`
  2. `src/lib/vault/`
  3. `src/lib/filesystem/` and `src/lib/markdown/`
  4. `src/actions/`

## What happens to each comment

| It is | Do |
| --- | --- |
| Repeats what the code or the name says | Delete |
| A rule or edge case the code can't show | One `//` line |
| A finding saved in 17a | `// Why: context/docs/git-vault-notes.md § <Section>` |
| A finding 17a missed | Add it to the doc first, then point to it |
| What a test proves | Delete if the test's name says it, otherwise one `//` line |

- A safety comment is never just deleted: path checks, the conflict side rule, the write queue, hidden credentials, no shell. It becomes one line that says what breaks
- References such as `§5.9`, `spec 5` and `todo phase 4` name no file, or an old plan. Drop them, or write the doc's path
- These comments say that `status()` takes the index lock. It no longer does inside DevVault, so don't carry that over. Point to `git-vault-notes.md` § Index lock:
  - `assertWritable` in `src/lib/vault/mutations.ts`
  - `conflictedPaths` in `src/lib/git/simple-git-service.ts` and `src/lib/git/types.ts`

## Out of Scope

- Any change to code, names or test titles
- `src/app/`, `src/components/`, `src/types/`, the files directly in `src/lib/`, and `scripts/`: 17c

## Notes

- Depends on: 17a. A comment can't be cut before its finding is saved
- Constraints: editors show `/** */` text on hover and not `//` text. The standard accepts that loss
- The rule was tried on a scratch copy. Across the whole project it finds 504 block comments, 58 long ones and 241 stacked lines
- Verification:
  - **No code changed:** print every file from `main` and from the branch with TypeScript's printer (`ts.createPrinter({ removeComments: true })`, with `ScriptKind.TS` for `.ts`), ignore whitespace and trailing commas, and compare. Tried on a scratch copy: with every comment removed 0 of 127 files differ, and it caught one changed number and one changed class
  - `npm run check` passes with the same number of tests
  - Put a block comment, an 80-character comment and two stacked lines in a cleaned file: lint reports all three. Remove them
  - Read every `Why:` pointer once: the section exists and explains that line
- **Deviations recorded during implementation**:
  - Findings that 17a missed, now in the docs: conflicted files that can't be read (`git-vault-notes.md` § Unreadable files), why saving must give the same bytes (`code-notes.md` § Frontmatter), the extra check for a paused rebase after a failed pull (§ Operation in progress), and `-z` in the conflict check (§ Index lock)
  - A pointer is written as `git-vault-notes.md § <Section>` when the full path doesn't fit in 75 characters, and says what it explains instead of `Why:` where there is room
  - The dividers in long files stay, in a short form: `// --- Items ---`
  - The old comment on `MutationResult.commit` was wrong: it is always null, because `autoCommit` commits later
  - Added at test: `eslint-rules/short-comments.test.ts`, 8 tests for the rule, and `eslint-rules/` in `vitest.config.mts`. So the total is 556 tests, not 548
  - Found at review: the old comments on `UNTRACKED_PATH` blamed items that were never committed. It is about files Git doesn't track, because every save is staged
  - Found at review: the rule lets two `{/* ... */}` lines in a row pass. Moved to 17c, which covers the components

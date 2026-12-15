# Restructure Guide

One short pass over the code before phase 25. Follow the steps in order. Each tool runs once.

**The rule:** the app must behave exactly the same afterwards. A finding that changes behaviour, even a bug fix, is written down and fixed later, on its own.

## Overview

| Step | What you run | Changes code? |
| --- | --- | --- |
| 1 | `code-scanner` agent | No |
| 2 | `refactor-scanner` agent | No |
| 3 | A prompt that turns both reports into one spec | No |
| 4 | `/feature load`, then `/feature start` | **Yes** |
| 5 | `/cleanup run` | **Yes** |
| 6 | `/feature test`, then `/feature review` | No |
| 7 | `/feature complete` | Commits and pushes |

**Why this order:** problems first, then duplicates, so both end up in one list. Cleanup comes after the changes, because moving code leaves unused imports and files behind. Testing comes last, so it covers everything.

## Before you start

- You are on `main`, and `git status` shows nothing except this guide
- Use one session for all steps, as step 3 needs the reports from steps 1 and 2

## Step 1: Find problems

The code that reads and writes the vault, runs Git, or handles input. Paste:

```text
Run the code-scanner agent once, on these only:
- src/actions, src/app/api, src/hooks
- src/lib/vault, src/lib/git, src/lib/filesystem, src/lib/search
- src/components/dashboard/item-drawer/MarkdownView.tsx and the markdown-view folder beside it
Skip test files. Check each finding in the code yourself and drop the wrong ones. Report only, change nothing.
```

## Step 2: Find duplicates

The code that grew most in phases 18 to 24. Paste:

```text
Run the refactor-scanner agent once, on these only:
- src/hooks, src/actions, src/components/dashboard
- src/lib/vault/mutations.ts (911 lines: can it be split?)
Skip test files. Check each finding in the code yourself and drop the wrong ones. Report only, change nothing.
```

## Step 3: Choose what to change

Paste:

```text
Write context/features/restructure-code.md from the two reports, in the usual spec format. No other file changes.
- Goals: at most 8 changes, the most useful first. Each one keeps the behaviour the same and names its files
- Leave out duplicates in only two places, unless the code is long or easy to get wrong
- "Found, not fixed here": every finding that would change behaviour, with file, line and severity
- First goal: before any change, record how the app behaves on a throwaway vault, so that step 6 can compare
- Existing tests stay as they are. Only their import paths may change
- context/docs/restructure-guide.md belongs to this feature. It is for one use, so it is not in context/README.md
```

Read the spec, and remove any goal you don't want. **If it lists a critical problem, stop** and fix that first with the normal fix workflow.

## Step 4: Make the changes

```text
/feature load restructure-code
```

```text
/feature start
```

If `npm run check` fails because a test expects something else, the change is wrong, not the test.

## Step 5: Clean up

```text
/cleanup run
```

It lists numbered items and asks which to fix.

- **Say yes to:** unused imports, unused files, `console.log`, old TODO comments, docs that no longer match
- **Say no to:** anything that changes what the app does
- Check each unused file before you agree to delete it

## Step 6: Prove that nothing changed

```text
/feature test Repeat the recording from the first goal and compare it with the one from before. Report every difference.
```

The vault and Git code have many unit tests. **Most hooks have none**, so this comparison in the browser is their only check.

```text
/feature review
```

Continue only when there are no differences and `npm run check` passes.

## Step 7: Finish

```text
/feature complete
```

Then go on with phase 25: `/todo spec`. Fix the list under "Found, not fixed here" separately, the serious ones first.

## Not included, on purpose

- `src/components/ui`: shadcn files, which we keep close to the original
- Test files, seed scripts, and the small `settings` and `vault` component folders
- The `convention-auditor` and `ui-reviewer` agents: phase 17 covered the conventions, and phase 29 will cover the UI

## If something goes wrong

Nothing is committed before step 7. Until then, ask to undo one change or to drop the whole branch, and `main` stays as it was.

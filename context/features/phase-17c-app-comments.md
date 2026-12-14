# Phase 17c — Comments in the App

## Status

Not Started

## Goals

- Bring the remaining comments to the rule, with the same table as 17b:
  1. The files directly in `src/lib/`, and `src/types/`
  2. `src/components/dashboard/` and `src/components/vault/`
  3. `src/app/`
  4. `scripts/`, `vitest.config.mts` and the other config files
- Make `devvault/short-comments` report a second `{/* ... */}` line straight after another, as it does for `//`, with a test. There are no such cases today
- Turn on `devvault/short-comments` for the whole project. `src/components/ui/` stays exempt
- Update `context/coding-standards.md`: remove the line that says old files are trimmed in phase 17, and say that lint enforces both rules
- Remove the checks from `.claude/agents/convention-auditor.md` that lint now does: import paths and comment length. Keep what lint can't judge: narration, and findings that belong in a doc

## Out of Scope

- Any change to code, markup, class names or copy
- `context/docs/feature-history.md` and older specs: they are records

## Notes

- Depends on: 17b
- Constraints: `{/* ... */}` in JSX is allowed on one line, with the same limit
- Verification:
  - The comparison with TypeScript's printer from 17b shows no code changed
  - `npm run check` passes with the same number of tests
  - Because the code is proven the same, a short look in the browser is enough: the dashboard, one type page and one collection at 1280px and 375px, with no console errors. Reading the user's vault is fine; nothing is written
  - A bad comment in a component and one in a page both fail lint. Remove them

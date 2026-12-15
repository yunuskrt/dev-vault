# Fix — The Client-Boundary Test Misses Bare Imports

## Status

Completed

## Goals

`src/lib/client-boundary.test.ts` follows the imports of every `'use client'` file and fails if one reaches a server-only file. Its import pattern needs a `from`, so a bare import such as `import '@/lib/ai/client'` is never followed. Worse, the pattern's clause runs on to the next `from`, so the bare import is swallowed into the next import statement. A client file could import any server-only root this way and the test would still pass.

- A bare import (`import '…'`) counts as a value import, and the walk follows it
- The import pattern stops at its own statement: its clause can't hold a quote or a semicolon, so it can't run past a bare import into the next one
- Tests of `valueImports` itself, on short sources in the test file:
  - a bare import is found
  - a bare import followed by a named import gives both, each with its own path
  - a type-only import is still skipped
- `context/docs/code-notes.md` § Server and browser gets one bullet: bare imports count
- Nothing in the test is weakened: every existing test and root stays as it is

## Notes

- Found in the 25a review on 2026-12-15, and made a separate fix by the user, to land before 25b adds the first browser code next to the AI files
- The gap is older than 25a and covers every root, not only the AI files
- Until then, the `import 'server-only'` line at the top of each server-only file stops such an import when the app is built
- Out of scope: other import forms (`require`, `import x = require(…)`); the code doesn't use them
- Proof, each undone after:
  - remove the bare-import handling: a new `valueImports` test fails
  - add `import '@/lib/ai/client'` to a client file: the `src/lib/ai/client.ts` root test fails
- Verification: `npm test` and `npm run check`. No browser check: only a test changes

**Deviations recorded during implementation:**

- A fourth test was added: a type-only import after a bare import. With the old pattern it was read as a value import, so the stricter pattern stops wrong failures, not misses; going back to the old pattern failed no other test
- The stricter pattern also drops one false hit, a comment in `src/lib/git/types.ts` read as an import. Checked against all 266 source files: every other import is still found
- The new reading found one bare import in a client file, `import '@/hooks/useBackGuard'` in `DashboardShell.tsx`. It reaches only React, so no root test fails
- Found in review: the stricter pattern missed an import whose list holds a comment with a quote or `;`. Comments are now stripped before imports are read (only after a space or a line start, so `https://` and `**/*` stay), with two more tests: a comment inside an import list, and an import that is only in a comment. Same 1,238 imports found in all 266 source files with and without stripping

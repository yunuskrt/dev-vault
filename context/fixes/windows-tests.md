# Fix — Tests Fail on Windows

## Status

Completed

## Goals

On Windows, `npm run check` fails at the tests: 13 of 1087 fail, in 9 of 63 files. The code is unchanged from the macOS computer, where all of them pass. Every failure comes from the platform, not from the app:

- **Slow Git (5 tests):** the Git-heavy tests run past Vitest's 5-second default. The `EBUSY` clean-up errors follow from the timeouts
  - `src/lib/git/conflicts.test.ts` (3), `src/lib/git/sync.test.ts` (1), `src/app/api/items/upload/route.test.ts` (1, six files at once)
- **Symbolic links (6 tests):** `fs.symlink` fails with `EPERM`, as Windows allows links only with Developer Mode, which the user keeps off
  - `src/lib/vault/assets.test.ts` (2), `src/app/api/assets/[...path]/route.test.ts` (1), `src/app/api/items/upload/route.test.ts` (1), `src/lib/vault/mutations.test.ts` (1), `src/lib/vault/writer.test.ts` (1)
- **`*` in a file name (1 test):** `src/lib/vault/git-state.test.ts` renames a file to `st*.md`, a name Windows refuses
- **`chmod` (1 test):** `src/actions/vault.test.ts` locks the vault with `chmod 0o000`, which Windows ignores, so no unexpected error happens

The fix:

- A longer test timeout, so the Git tests finish on Windows
- The symlink, `*` and `chmod` tests skip on Windows only, and still run on macOS and Linux
- No app code changes
- `npm run check` passes on Windows: typecheck, lint, format, tests and build

## Notes

- Found at the take-over on the Windows computer on 2026-12-15. Only Windows has been tried; macOS and Linux are not on hand to re-run
- Already fixed outside the repo: Git for Windows checks files out with CRLF (`core.autocrlf=true`), which failed 281 files in Prettier and 6 tests. The user set `git config --global core.autocrlf false` and refreshed the working tree
- Trade-off the user accepted: 3 of the skipped symlink tests prove that no file is served through a link out of the vault. On Windows they do not run; Developer Mode would bring them back
- Skips use `it.skipIf(process.platform === 'win32')`, with one short comment saying why
- One global `testTimeout` in `vitest.config.mts`, unless a per-file timeout proves enough
- Timeout set to 30 s. On Windows the slowest test without its own limit took 7.8 s. The six tests with their own limit (10–30 s) keep it, each at least twice its time here
- Verification:
  - `npm test` on Windows: 0 failures, and the skipped count is the 8 expected tests
  - Run the full suite three times in a row: no timeout appears
  - `npm run check` passes
  - No app code in the diff: only test files, `vitest.config.mts` and this spec

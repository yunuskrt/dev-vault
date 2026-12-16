# Test Action

Proves the feature works: in the browser, in unit tests, then with every check.

## 1. In the browser

Skip only if nothing on screen changed, and say so.

1. Choose the server:
   - Read-only checks may use the running dev server on port 3000
   - **Anything that writes, commits or syncs runs on a throwaway vault** on port 3100 (`context/ai-interaction.md` § The User's Vault Is Not Test Data)
2. With the Playwright MCP, open every affected page and check:
   - the happy path, by using it as a person would
   - the empty, loading and error states the feature can reach
   - 375px and 1280px widths, and keyboard use for anything interactive
   - the console: no errors, no hydration warnings
3. For a write, read the file back from disk, and `git status` or `git log` where Git is involved. Don't trust the toast
4. Stop only the servers you started, and confirm the user's vault is unchanged

## 2. Unit tests

1. Find the server actions, services and utilities this feature added or changed, and their existing tests
2. Write Vitest tests for logic that has none:
   - the happy path and the error cases
   - not components or pages
   - no test for its own sake; use judgement
3. Prove the tests that guard something that matters: lost data, security, Git. Once those tests pass, put one break per rule in a JSON file in the temp folder, and run them together with `npm run break -- <file>`:

   ```json
   [{ "name": "login shown", "file": "src/cli/program.ts", "find": "redactCredentials(text)", "replace": "text", "tests": ["src/cli"] }]
   ```

   - `find` must occur exactly once in the file. The code changes only in memory, so the dev server sees nothing
   - NOT CAUGHT: the test is too weak, or the break changes nothing. Fix the test, or say which
   - Other tests need no break

## 3. All checks

Run `npm run verify`, and fix what fails. It runs `npm run check` and then the end-to-end tests, and remembers the code that passed. Run it once, after the last change to the code.

## Report

- What was checked in the browser and what was seen
- Tests added, and what they cover
- The `npm run verify` result
- Anything not verified, and why
- The next command: `/feature review`

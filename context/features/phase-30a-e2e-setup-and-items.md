# Phase 30a — E2E Setup and Item Flows

## Status

Completed

## Goals

One command opens the real app in a browser, uses it as a person would, and reads the result back from disk. Nothing in it can reach the user's vault, their Git settings or OpenAI.

- **Playwright Test** (`@playwright/test`, a dev dependency) with `playwright.config.ts`: tests in `e2e/*.spec.ts`, Chromium only, a trace and a screenshot kept only for a failure
- **`npm run test:e2e`** builds the app, then runs the tests. `playwright-report/` and `test-results/` are ignored by Git, Prettier and ESLint
- **`e2e/fixtures.ts`: each test gets its own world,** removed at the end, also after a failure:
  - A seeded Git vault in a temp folder, with one commit
  - The built app on a free port, started with `next start` on `127.0.0.1` and stopped after the test. A start takes about 0.7 s (measured 2026-12-16), so no test shares a vault and the order never matters
  - The environment of § Safety
  - A test fails on any console error it didn't expect
- **Item flows,** each checked on the page and on disk:
  - Create a note and a snippet: the dialog closes, the item is in its list, the file has the right frontmatter and text
  - Read: a card opens the drawer with the content, tags and dates, and the address holds `?item=`
  - Edit: the form shows the current values; after saving, the drawer, the list and the file have the new ones
  - Delete: after the confirmation the drawer closes, and the card and the file are gone
  - Favorite and pin, from a card and from the drawer
  - Upload an image: the file and its `.md` are on disk, and the gallery shows it
  - Create a collection, add an item to it, open its page
  - Commit: the panel goes from uncommitted to clean, and `git log` has the commit
- **Unsaved text:** closing New Item with text in it asks first
- **Search:**
  - A search in the header opens a result with the keyboard
  - **Enter before the results arrive** opens the right item, in the header search and in the palette. The test holds `/api/search` back, so it doesn't depend on speed
- **Vault missing:** the setup screen, and **Try again** once the folder is back
- `README.md`, `CLAUDE.md` § Commands and `context/ai-interaction.md` § Workflow name the command, and `.claude/skills/feature/actions/test.md` runs it beside `npm run check`

## Safety

The app and the seed script both load `.env.local`, which holds the real vault's path and the OpenAI key. A variable that is already set wins over the file, also when it is empty (checked 2026-12-16), so the fixture always sets all of these and never leaves one out:

| Variable | Value |
| --- | --- |
| `DEVVAULT_PATH` | The temp vault. The fixture refuses any path outside the temp folder |
| `OPENAI_API_KEY` | Empty, or a fake key in 30c |
| `OPENAI_BASE_URL` | Always a local address, even with no key |
| `GIT_CONFIG_GLOBAL` | A temp file with a test name and email, and an empty `credential.helper`, so the user's login store, hooks and signing aren't used |

One test proves it: with no key given, Settings says **Not set**.

## Open Questions

Answered at load on 2026-12-16, both with their defaults:

- Should `npm run check` include these tests? No, a command of its own, because they need a browser download and take longer. `/feature test` runs both, and CI will too (phase 34)
- How many flows? The ones above, because unit tests already cover the rules behind them. A bug found later adds its own test

## Out of Scope

- Sync, conflicts and a remote: 30b. AI: 30c. Phone sizes and returning to the window: 30d
- Firefox and WebKit: Chromium only, chosen on 2026-12-16
- CI: phase 34
- Screenshot comparison

## Notes

- Depends on: none
- Constraints:
  - The browser is a separate download: `npx playwright install chromium`
  - Run the seed script as its own process, as `npm run seed` does. Importing it into a test fails on `server-only`
  - In a fixture, name Playwright's second argument `provide`, not `use`: the React lint rule takes `use()` for a hook
  - Find elements by role and name, as a screen reader does. No test ids in the app
  - The app answers only on `localhost` and `127.0.0.1` (`src/proxy.ts`)
  - A build replaces `.next/`, so the tests can't run beside another build. The user's dev server has `.next/dev/` of its own
- **Deviations recorded during implementation:**
  - The fixtures are split: `e2e/fixtures.ts` holds only the Playwright part, and `e2e/support/` the environment, the vault, the server and the page helpers
  - The fixture also drops every `GIT_`, `OPENAI_` and `DEVVAULT_` variable of the terminal first, and sets `GIT_CONFIG_NOSYSTEM`, so a setting like `GIT_DIR` can't lead a test to another repository
  - The server picks its own free port (`next start -p 0`) and prints it, so two tests can't choose the same one
  - A page counts as ready once the palette's shortcut button shows, as only the browser renders it. A click before that is lost
  - Enter before the results: older results are on the screen at that moment, so the test also proves that Enter doesn't open one of them
  - One more test: the guard refuses the home folder, the temp folder itself and the project
  - `context/coding-standards.md` § Testing names the command and the fixtures too
  - The tests run in UTC (`TZ`): the app shows dates in the computer's time zone, so a test that reads a date failed in Kiribati and Pago Pago
  - `.claude/skills/feature/actions/review.md` and `complete.md` run the command too, so a fix made after `/feature test` can't skip it
- Verification:
  - `npm run test:e2e` passes three times in a row, and once with the tests in another order
  - Each flow fails when its code is broken once
  - Afterwards: no server or temp folder is left, and `git -C ~/devvault status --short` and its last commit are the same as before
  - `npm run check` passes

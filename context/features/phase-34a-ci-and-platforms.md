# Phase 34a — CI and Platforms

## Status

Completed

## Goals

Every push is checked on Linux, Windows and macOS, the package included, so a release is never the first run on a system.

- **CI workflow** `.github/workflows/ci.yml`, on every push to `main` and every pull request:
  - A matrix of `ubuntu-latest`, `windows-latest` and `macos-latest`, on Node 22 (the lowest we support, 22.12, or the newest 22)
  - Steps: `npm ci`, `npm run check`, `npx playwright install --with-deps chromium`, `npx playwright test`, then `npm run test:package`
  - Git gets a name and email in the job, as the tests' own repositories need them
  - Playwright's report is kept as an artifact when a run fails
  - No secrets: nothing in it needs an OpenAI key or an npm token
- **Fixes for what fails on Linux or Windows.** Each one is recorded as a deviation with its cause. The CLI's Ctrl+C path on Windows (`src/cli/stop-app.ts`, `start-system.ts`) is read against Node's docs and given a unit test for what Windows does differently, if anything
- **`npm run test:package` on all three systems** (`scripts/test-package.ts`): `tar`, the global prefix's `bin` folder and the command's name differ on Windows (`devvault.cmd`)
- **Git messages in English.** `src/lib/git/errors.ts` matches Git's English text, so DevVault starts Git with English messages, whatever the user's language:
  - Set on our own process next to `GIT_TERMINAL_PROMPT` in `src/lib/git/simple-git-service.ts`, and allowed through simple-git if it drops it
  - Only messages change: file names with other letters must still work
  - The reason goes in `context/docs/git-vault-notes.md`, with a pointer comment
  - Unit test: with a non-English language set in the environment, a known Git error still maps to its code (skips where Git has no translations installed)
- **ESLint 10**, if `eslint-config-next` and its plugins work with it: `npm run lint` passes with no rule turned off to make it pass. Otherwise stay on 9 and record why

## Open Questions

Defaults stand unless changed at load:

- Run the full matrix on every push? Default: yes, on pushes to `main` and on pull requests, because a public repository's Actions minutes are free. If the repository is private, Windows and macOS minutes count double and tenfold, and the matrix moves to pull requests and tags only
- Move to ESLint 10 now? Default: yes if lint passes unchanged, because `eslint-config-next` 16.5.2 accepts `eslint >=9` and ESLint 9 gets no more updates

## Out of Scope

- Publishing, the README, the license and the version: 34b and 34c
- Checks with a real finger, Safari and a real phone: 34c
- Running CI against a real OpenAI key or a real remote with a login: never in CI

## Notes

- Depends on: 33b
- Answered at load: the repository is public, so the full matrix runs on every push to `main` and every pull request; ESLint 10 is tried
- Constraints:
  - CI is outward-facing: pushing a branch to GitHub to see it run needs the user's yes at `/feature test`. `/feature complete` pushes `main`
  - Windows tests that only make sense on Unix already skip there (Fix Windows Tests); don't skip more to make CI green, fix the cause or record why
  - `src/lib/client-boundary.test.ts` stays as it is
- Verification:
  - Locally: `npm run verify` and `npm run test:package` on macOS
  - Git language: the unit test, and by hand `LANG=de_DE.UTF-8` (or another installed language) against a throwaway repository
  - CI: the workflow run on the pushed branch is green on all three systems; its link goes in the spec
  - Not checkable here: Ctrl+C in a real Windows terminal
- **Deviations recorded during implementation:**
  - Git's language is set with `LANGUAGE=en`, which no goal names. `LC_MESSAGES` loses to a user's `LC_ALL`, and `LANGUAGE` needs no permission from simple-git, as it doesn't start with `GIT_`
  - An app or browser that DevVault opens doesn't get our `LANGUAGE`, or on Linux it could start in English (`src/lib/opener.ts`)
  - Ctrl+C on Windows needed a fix, not only a test: `kill('SIGINT')` ends the app at once there and could cut off a save. DevVault now waits for the Ctrl+C that the console has sent, and ends the app after 5 seconds
  - `.gitattributes` is new: Git on Windows would check the files out with CRLF, and the format check would fail
  - ESLint is 10.17.0. Three plugins don't name it as supported, but the same rules are active and the same planted mistakes are found as with 9.39.5. `eslint-config-next` is 16.5.1, not 16.5.2, and accepts it too
  - `npm run test:package` and the end-to-end test of `devvault start` end the app on Windows with `taskkill`, as a script can't send a Ctrl+C there (`scripts/process-tree.ts`)
  - The CI job on Linux adds the German language, or the test with a German Git would skip everywhere
  - By hand, Git's language was measured with GNU gettext, the library Git uses, as Apple's Git has no translations. A real German Git is checked only by the CI run on Linux
  - First CI run, Windows: 10 unit tests failed. Eight compared line ends, and Git for Windows checks files out with CRLF, so the unit tests now have Git settings of their own (`vitest.gitconfig`). The app was right: a new test shows that a vault with CRLF files reads and syncs. Two expected a full path, but the temp folder is inside the home folder there, which DevVault shows as `~`
  - Failed end-to-end tests are named on the run's page (Playwright's `github` reporter), as the logs need a GitHub login
  - The package test runs even after a failed test, so one run shows every problem
  - Second CI run, Windows: a folder name of more than 255 characters looked like a new folder, as Windows only answers "not there". `inspectFolder` now refuses it on every system, before anything is made. Two more tests expected a full path instead of `~`
  - Second CI run, Ubuntu: the test of `devvault start` expected npm to end with 0 after Ctrl+C. On Linux the shell that npm starts dies of the same Ctrl+C, so npm reports `SIGINT`. DevVault itself stopped correctly. Repeated here with `dash`; the test now accepts both, and still asks for "DevVault stopped." and a free port. `npm run test:package` checks DevVault's own exit code, without npm in between
  - Third CI run, Windows: the end-to-end tests needed `autocrlf` off too, and more time to delete a vault that a program has just left. 75 of 82 passed before that
  - Third CI run, Ubuntu: its Git has no German, so CI installs `language-pack-de`. The test is mandatory there, or it would have skipped without anyone noticing
  - Third CI run, macOS: "comes back when a missing vault is there again" could hang. When the page came back just after a check, the next try waited for a button that was gone. Repeated here with a shorter check; a fault of the test only
  - `npm run test:package` shows its error on the run's page too
  - Fourth CI run: Windows and macOS green. The package test on Windows had failed in the third run without a visible error. A message of npm in front of its JSON was suspected, and the test no longer reads such a message, but the sixth run points to a time limit instead. On Ubuntu Git answered in German, but the test expected "kein" with a small letter
  - Fifth CI run: Windows green, and the German Git test passes on Ubuntu. On Ubuntu and macOS the test of `devvault start` failed, because the open page logged that the server was gone after the test had stopped it. Repeated here once in 9 runs on a busy Mac. The test now allows that one message after the stop, and no error before it. Proved by letting the page ask the stopped server: the old test fails, the new one passes
  - Sixth CI run: Ubuntu and macOS green. On Windows 2 of 82 end-to-end tests failed after their own checks had passed, as the vault's folder was still busy when it was deleted. The `maxRetries` added after the third run had no effect there: Node's `rmSync` doesn't try a busy folder again, but `fs.promises.rm` does. Shown here with a simulated busy folder, and both places now use the second one
  - Sixth CI run, Windows: the package test ran into a time limit. It most likely was the 300 seconds for `npm install`, as both failed runs ended after 322 seconds, and a good one took 320. The limit is now 600 seconds, and a timeout names its command
  - "creates a snippet with the code editor" failed once on the Mac. The long list of languages moved by the height of its scroll arrow between press and release, so the click chose nothing. Shown here by holding the scroll event back: a click fails 10 of 10 times, Enter never. A fault of the test only, which now chooses with Enter
  - Seventh CI run: Windows green, the package test included. On Ubuntu "marks an item from its card and from the drawer" read a note while DevVault was saving it, and found it empty. This was a fault of the app, older than this phase: a full disk or a crash during a save could lose a note's text. DevVault now writes a draft and renames it into place (`context/docs/code-notes.md` § Saving a file). Added to this phase with the user's yes
  - Seventh CI run, macOS: the job never started, as GitHub had no free Mac
  - Eighth CI run, commit `b9d6f92`: **green on all three systems**, each with 82 end-to-end tests and the package test: https://github.com/yunuskrt/dev-vault/actions/runs/50057397972
  - After the review: `~/.devvault/settings.json` is saved with the same function, so it gets the retries on Windows too; a test checks that the draft is on the disk before it replaces the file; each push to `main` has its own group in CI, as GitHub drops a run that waits behind another

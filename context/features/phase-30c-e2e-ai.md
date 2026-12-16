# Phase 30c — E2E AI Flows

## Status

Completed

## Goals

Every AI button works in a real browser against the fake OpenAI server, also when OpenAI fails or the user doesn't wait.

- **`scripts/fake-openai.ts` can be started from a test,** on a free port, with the answer changed while it runs. The command line stays as it is. New answer: `server-error`, a 500
- **The good path,** each saved result read back from disk:
  - Suggest tags and Summarize, in the drawer and in the New Item form
  - Explain, and Ask with a question: the answer shows as Markdown, and a remote image isn't loaded
  - Optimize a prompt: **Use this** saves it, and dismissing leaves the file alone
- **Failures** give a clear message. After the first three, **Try again** works once the fake server answers well:
  - OpenAI down (`server-error`): "OpenAI has a problem right now"
  - Offline (nothing listens on the port): "OpenAI can't be reached"
  - Timeout (`no-answer`, which the fake server already has): "OpenAI took too long to answer". This test really waits, about two minutes (60 seconds and one retry), so it runs only with a command of its own, `npm run test:e2e:slow`. A normal run lists it as skipped
  - A refused key and no credit: no **Try again**, as it wouldn't help
- **Cancel** stops the request, and the fake server sees it closed
- **Closing the drawer while a suggestion saves,** for tags, the summary and **Use this**. The test holds the save back:
  - It succeeds: the "Saved" toast, and the file has the change
  - It fails: the "Could not save" toast
  - Another item opened meanwhile isn't changed and shows no message of the first one
- **No key:** a click on an AI button says that AI isn't set up, and everything else works

## Open Questions

Answered at load on 2026-12-16, changed from its default:

- How is the timeout tested? For real, but only when asked, with a command of its own. The default was to run it every time beside the others. That would make every full run at least two minutes long instead of about 30 seconds, and the run is now part of `/feature test`, `/feature review` after fixes, and `/feature complete`. A shorter limit only for tests doesn't belong in the app

## Out of Scope

- The real model and how good its answers are: 30d
- Limits, tag cleaning and error mapping: unit tests cover them

## Notes

- Depends on: 30a
- Known gaps covered: the timeout, OpenAI down, and the drawer closed during a save
- Constraints:
  - `README.md` and `CLAUDE.md` § Commands name the slow command, as it is easy to forget
  - `OPENAI_BASE_URL` always points at this computer (30a § Safety). A test that forgets it must fail, not call OpenAI
  - The SDK retries once, so a failure sends two requests (`AI_MAX_RETRIES`)
  - Hold a save back with Playwright's `page.route` on the Server Action, not with a delay in the app
- Verification:
  - `npm run test:e2e` and `npm run check` pass, and `npm run test:e2e:slow` once
  - The fake server's log shows every request, and nothing left this computer
  - Each failure test fails when its message is changed once
- Deviations recorded during implementation:
  - The slow test has a small config of its own, `playwright.slow.config.ts`. An environment variable in the npm script wouldn't work on Windows
  - The save fails for a real reason: the file is edited by hand while the save is held back. So the test also proves that the edit isn't overwritten
  - "Everything else works" without a key has no test of its own: all the tests of 30a and 30b run without one
  - Added in review: a test of **Test connection** in Settings, as it is an AI button too
  - Closing the drawer throws its state away, and Cmd+K doesn't open over it, so a message can't reach another item this way. The test checks that the other item's five status lines are empty, but it can't notice when the drawer's keys are lost
  - A normal run now takes about 45 seconds, not 30

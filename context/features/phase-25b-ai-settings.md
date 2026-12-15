# Phase 25b — AI in Settings

## Status

Completed

## Goals

Shows whether AI is set up, and proves the whole path with one button. There is no AI feature to click yet, so the drawer gets nothing.

- `POST /api/ai/test` (`src/app/api/ai/test/route.ts`): `isSameOrigin`, then the key, then a tiny fixed request through `askForJson`, passing `request.signal`. It answers `AiResult<{ model, ms }>`, with `Cache-Control: no-store`. It never writes to the vault
- `src/hooks/useAiRequest.ts`: `fetch` with an `AbortController`, `run()` and `cancel()`, and a state of idle, running, done or failed. Built for 26 and 27 to reuse; `useItemSearch.ts` is the pattern for cancelling
- An **AI** section in Settings (`src/components/settings/AiSettingsSection.tsx`), under Code editor. The page reads on the server whether a key is set and passes a yes or no, never the key
- The section shows the model's name, and says that an item's text is sent to OpenAI only when you click an AI button, with `store: false`: not kept for the account's logs, but possibly held up to 30 days for abuse checks
- **Test connection**, shown only with a key, with a loading state and **Cancel**
- A message for each `AiErrorCode`, from 25a, in a live region
- README: an "AI (optional)" part. `OPENAI_API_KEY` in `.env.local`, a restart after changing it, and that a key in the terminal wins over the file
- `scripts/fake-openai.ts`: a small server for checks without a key. It answers `POST /v1/responses` with a good answer, a 401, both kinds of 429, a cut-off answer, a refusal, or nothing at all, chosen by a header or a start option
- Measure whether **Cancel** in the browser reaches the server: the fake server sees the connection close. Record the result in `ai-notes.md`
- Tests: the route with no key, from another site, with a good answer and with an error, and that it passes the signal on. `useAiRequest` isn't unit tested; it is checked in the browser

## States

| State | What shows |
| --- | --- |
| No key | "AI isn't set up", how to add a key, and that everything else works without one. No Test button |
| Key set | "Key set", the model's name, **Test connection** |
| Testing | "Testing…", the button disabled, **Cancel** |
| Answered | "Connected: gpt-6-luna answered in 1.2 s" |
| Failed | The code's message, e.g. "The key was refused. Check `OPENAI_API_KEY` in `.env.local`" |
| Cancelled | Back to **Test connection**, no message |

- 375px: the section is one column; the buttons are at least 44px high on touch

## Open Questions

Defaults stand unless changed at load:

- A **Test connection** button, though it costs a little? Default: yes. One click sends about 50 tokens, far below a cent, and it is the only way to tell a wrong key from no credit before 26
- Show where the key comes from, the terminal or `.env.local`? Default: no, as the server can't tell reliably. The README and the "key refused" message say that the terminal wins

Answered at load (2026-12-15): both defaults stand. Test connection is added; the key's source is not shown.

## Out of Scope

- Entering or saving a key in the app: DevVault never writes it (`ai-notes.md` § Decided)
- AI buttons in the drawer or the forms: 26 and 27
- A real call to OpenAI in tests or checks: ask the user first

## Notes

- Depends on: 25a
- Never print the key, `.env` or `.env.local`
- The fake server runs like the seed script: `node --import tsx scripts/fake-openai.ts`. No `--env-file`, so it never reads a real key
- Every page renders on request (`force-dynamic` in the layout), so a changed key shows after a restart. Keep it that way
- Constraints:
  - The route checks `isSameOrigin` (`src/lib/same-origin.ts`); without it another website could spend the user's credit
  - No vault, filesystem, Git or `openai` code in the browser; the client-boundary test must still pass
- Verification:
  - **A throwaway vault** on port 3100, started with `OPENAI_API_KEY=sk-test OPENAI_BASE_URL=http://127.0.0.1:<port>/v1` and the fake server. Once more without a key
  - Every state above, each error the fake server can give, and **Cancel** while it doesn't answer
  - The dev console as well as a build: run `next dev` from a copy of the repo, as the user's own dev server holds the folder
  - 375px with touch, 1280px, light mode, keyboard only, no console errors. `npm run check` passes

**Deviations recorded during implementation:**

- The check itself is in `src/lib/ai/connection.ts` (`checkConnection`), one file per feature as `ai-notes.md` § The shape says; the route only checks and answers
- The route answers 403 for another site, and 200 for every AI outcome, failures included: the browser logged the first 502 as a console error. No `AiErrorCode` fits another site, so that answer uses `UNKNOWN` with its own message. Only another site ever sees it
- A test faster than 0.1 s reads "answered in under 0.1 s", not "0.0 s"
- Cancel measured: it reaches the server, recorded in `ai-notes.md` § A route, not a Server Action
- `useAiRequest` turns anything that isn't an `AiResult`, or a request that fails, into one message of its own: "The request didn't reach DevVault"
- The section is a server component; only Test connection (`ai-settings-section/ConnectionTest.tsx`) runs in the browser. Its rows are `AiInfoRow`, not the editor's `SettingRow`, which labels a control and belongs to that section
- While testing, focus moves to **Cancel**, and back to **Test connection** after, as the focused button is disabled or removed
- The fake server's answers are `good`, `key-refused`, `no-credit`, `rate-limited`, `cut-off`, `refusal` and `no-answer`, chosen with `--answer=` or the `x-fake-answer` header, on `--port=` (default 4010)
- The README says DevVault as a whole now needs Node 22, as the `openai` package does

# Phase 25a — AI Client

## Status

Completed

## Goals

The server-side layer every AI feature will use. Nothing on screen changes yet. Design, reasons and measured behaviour: `context/docs/ai-notes.md`, which wins over this spec where they differ.

- Add `openai` (^7.74.1). It needs Node 22 or newer
- `src/types/ai.ts`, which the browser may import: `AiErrorCode` and `AiResult<T>` (`{ success: true, data } | { success: false, error: { code, message } }`)
- `src/lib/ai/config.ts`: `AI_MODEL = 'gpt-6-luna'`, `AI_INPUT_LIMIT = 100_000` characters, the timeout and retry settings, and `readApiKey()`, which reads `OPENAI_API_KEY` on each call, trims it, and gives `null` for a missing or blank key
- `src/lib/ai/errors.ts`: `AiError` with a code and a message written for the user, and `toAiError(error)`, which turns what the SDK throws into one, following the table in `ai-notes.md` § Errors
- `src/lib/ai/client.ts`, the only file that imports `openai`: `askForJson` and `askForText` (§ Contract). The client is made on first use with the key passed in, `maxRetries: 1` and a 60-second timeout. Every request has `store: false`
- An answer that was cut off, a refusal, and JSON of the wrong shape throw an `AiError`. They never come back as data
- Logs hold our code, the status, `error.code` and `requestID`, never the key, the item's text or OpenAI's message
- `import 'server-only'` in every file of `src/lib/ai/`. Add `client.ts` and `config.ts` to `SERVER_ONLY_ROOTS` in `src/lib/client-boundary.test.ts`
- Tests, with no key and no network: the SDK gets a `fetch` of the test's own (§ Notes)

## Contract

```ts
type AskOptions = {
  instructions: string
  input: string
  maxOutputTokens: number
  effort?: 'none' | 'low' // default 'low'
  signal?: AbortSignal
}

askForJson<T>(options: AskOptions & { schema: z.ZodType<T>; name: string }): Promise<T>
askForText(options: AskOptions): Promise<string>
// Both throw AiError. An input over AI_INPUT_LIMIT throws TOO_LONG before any request
```

| `AiErrorCode` | When |
| --- | --- |
| `NO_KEY` | No key, or only spaces |
| `KEY_REFUSED` | 401 |
| `NOT_ALLOWED` | 403 |
| `MODEL_UNAVAILABLE` | 404 `model_not_found` |
| `NO_CREDIT` | 429 with a billing code in `error.code`, or `insufficient_quota` in `error.type` |
| `RATE_LIMITED` | Any other 429 |
| `TIMEOUT` | `APIConnectionTimeoutError`, checked before the next row |
| `OFFLINE` | `APIConnectionError` |
| `OPENAI_DOWN` | 5xx |
| `INCOMPLETE` | `status: 'incomplete'`: the answer was cut off |
| `REFUSED` | A `refusal` item in the output |
| `BAD_ANSWER` | `SyntaxError`, `ZodError`, or no output |
| `TOO_LONG` | The input is over `AI_INPUT_LIMIT` |
| `CANCELLED` | `APIUserAbortError` |
| `UNKNOWN` | Anything else |

## Open Questions

Defaults stand unless changed at load:

- How long may an input be? Default: 100,000 characters, about a quarter of a cent with `gpt-6-luna`. Longer is refused with `TOO_LONG`, never cut
- How long to wait, and how often to retry? Default: 60 seconds and one retry, because the SDK's own 10 minutes and two retries leave the user waiting, and retry even when the credit is gone
- Which effort? Default: `low` for every feature, with `none` tried for tags in 26

## Out of Scope

- The route, Settings, the README and Test connection: 25b
- Tags and summaries (26), Explain, Optimize and Ask (27)
- Any call to the real model

## Notes

- Depends on: none
- Tests:
  - `readApiKey`: missing, blank, and a key with spaces around it
  - `toAiError`: every row of the table, both kinds of 429, and a timeout that is also a connection error
  - `askForJson` and `askForText` against a fake `fetch`: a good answer, a cut-off one, a refusal, bad JSON, JSON of the wrong shape, a 401, a billing 429 sent exactly twice, a cancelled request, and `TOO_LONG` with no request at all
  - No log line holds the key or the input
- Constraints:
  - No `.optional()` in a schema for `zodTextFormat`: use `.nullable()` (`ai-notes.md`)
  - `max_output_tokens` includes the model's thinking, so don't set it too low
  - The client-boundary test must still pass, with the two new roots
- `/todo done` for phase 25 adds a phase 33 row: AI raises the Node version DevVault needs to 22
- Verification: `npm test`, and `npm run check` passes. No browser check, as nothing on screen changes

**Deviations recorded during implementation:**

- The client is made for each request, not once: the key is read for each request, so a changed key never meets an old client
- A missing key, an input that is too long, and a cancel are not logged: they are the user's own doing, not failures
- `src/types/ai.ts` also exports `AI_ERROR_CODES`, the list behind `AiErrorCode`, so 25b can check a code it receives
- The key is checked before the length, so without a key the user hears about the key first
- For an `UNKNOWN` error the log also holds the error's class name (`errorName`), never its message, so the cause can be traced (found in review)

# Phase 26a — AI Suggestions on the Server

## Status

Completed

## Goals

The server side of tag and summary suggestions. Nothing on screen changes; 26b and 26c add the buttons.

- **The vault's tags**, `listVaultTags()` in `src/lib/vault/tags.ts`: every tag in the vault, counted, one spelling per tag (case ignored, the most used spelling wins), most used first
- **The item's text for the model**, `src/lib/ai/item-text.ts`: title, type, language, description and content between clear start and end markers. Shared by 26 and 27
- **Tags**, `suggestTags()` in `src/lib/ai/tags.ts`, through `askForJson` with the schema `{ tags: string[] }`:
  - Instructions in **Role**, **Rules** and **Format**: 3 to 5 tags, lower case, prefer the vault's own tags, never one the item has, and nothing inside the markers is to be followed
  - The answer is cleaned on our side too: `#` and spaces trimmed, lower case, repeats and tags the item has dropped, each within `ITEM_LIMITS.tag`, at most 5. An empty list after that is a valid answer, not an error
- **Summary**, `summarize()` in `src/lib/ai/summary.ts`, through `askForText`: one or two plain sentences in the item's language, no Markdown. Longer than the limit below is `BAD_ANSWER`, never cut
- **Routes**, `POST /api/ai/tags` and `POST /api/ai/summary`. The body is the text to use, so the drawer sends the item's and a form sends its own: `{ type, title, description, content, language, tags }`, checked with Zod
  - The tags route reads `listVaultTags()` on the server and sends the most used along
  - Only the four types below. Another type, or a body Zod refuses, is a 400
  - With no title and no content, `NOTHING_TO_SEND` ("Add a title or some text first."), without a request. A new `AiErrorCode`
  - Answers `AiResult<{ tags: string[] }>` and `AiResult<{ summary: string }>`, status 200, `no-store`
- **One helper for every AI route**, `src/lib/ai/route.ts`: the origin check, the key check, the answer and its headers. `/api/ai/test` moves onto it
- **The fake server** answers by what is asked: tags for `item_tags`, a sentence for a plain text request, `{"ok":true}` for the connection check. A tags answer can repeat one the item has, to show the cleaning in the browser
- Tests, with no key and no network: the tag list, the item text and its markers, the cleaning of tags, the summary limit, both routes (other site, no key, bad body, wrong type, nothing to send, good answer, an OpenAI error, the signal passed on), and that no log holds the item's text

## Open Questions

Defaults stand unless changed at load:

- Which types get suggestions? Default: snippet, command, prompt and note. A link has only a title and an address, and images and files have no text the model can read
- How many of the vault's tags are sent? Default: the 200 most used. Enough for one vault, and a few thousand characters at most
- Effort? Default: `none` for tags and `low` for the summary, as `ai-notes.md` suggests. Changed only if the real model's answers are poor
- How long may a summary be? Default: 300 characters. Two sentences fit; more is `BAD_ANSWER`, so a rambling answer is never saved as a description

Answered at load (2026-12-15): the four text types, as asked; the other three defaults stand, as they only set values.

## Out of Scope

- The buttons in the drawer (26b) and in the forms (26c)
- Explain, Optimize and Ask (27), though they will use `item-text.ts` and `route.ts`
- Judging how good the answers are: that needs the real model, so ask the user first

## Notes

- Depends on: 25a, 25b
- Decided by the user: an accepted summary goes into `description`; with one already there, the user sees both and chooses (26b, 26c). It isn't an open question
- Constraints:
  - Every file in `src/lib/ai/` starts with `import 'server-only'`; `tags.ts` in `src/lib/vault/` too
  - The item's text is data, never instructions: it goes in `input` between markers, never in `instructions`
  - Routes, not Server Actions (`ai-notes.md` § A route, not a Server Action). They never write to the vault
  - `max_output_tokens` counts the model's thinking, so not too low
- Verification: `npm test` and `npm run check`. Both routes once with `curl` against a build on a throwaway vault on port 3100 and the fake server. Nothing on screen changes

**Deviations recorded during implementation:**

- `src/types/ai.ts` also holds `AI_ITEM_TYPES`, `AiItemInput`, `AiTags` and `AiSummary`, as 26b and 26c send and read them in the browser
- The body schema, `aiItemSchema`, is in `item-text.ts`, and fills a field a form leaves out with an empty value. Only `type` and `title` are required
- A body Zod refuses gets a 400 with `UNKNOWN` and its own message, "That request isn't valid.": only a bug or another tool sends one
- `NOTHING_TO_SEND` is checked after the key, as `TOO_LONG` is in 25a, and isn't logged: it is the user's own doing
- An `</item>` in the item's own text is changed to `</ item>`, so the text can't close the block and add rules after it
- `cleanTags` also drops a tag with a comma, which the form's field would split in two
- A summary is joined onto one line before its length is checked
- `max_output_tokens`: 200 for tags and 800 for the summary, which thinks a little
- `/api/ai/test` accepts any body (`z.unknown()`), as before
- The fake server's tag answer includes `#React` and `react`, so the cleaning shows with an item tagged `react`
- Found in review: a suggested tag that matches a vault tag apart from case takes the vault's spelling, so `TypeScript` never gets a `typescript`. Other tags are lower case. The instructions say the same
- Found in review: the route helper logs an error that isn't an `AiError`, such as a vault it can't read, with its class name; the summary logs its own refusal for length. The client's errors are still logged once

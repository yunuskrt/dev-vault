# Phase 27a — AI Answers on the Server

## Status

Completed

## Goals

The server side of Explain, Optimize and Ask. Nothing on screen changes; 27b and 27c add the buttons.

- **One helper for fake model answers in tests**, `src/lib/ai/test-answers.ts`: an answer with text, one that was cut off, a refusal and an API error, plus a same-origin request. It replaces the copies in the six test files that have one: `client`, `tags` and `summary` in `src/lib/ai/`, and the three route tests. Done first, and no test is weakened by it
- **A limit per feature.** `askForText` accepts a lower input limit than `AI_INPUT_LIMIT`, and the `TOO_LONG` message names the limit that applied. Today it always says 100,000
- **Explain**, `explain()` in `src/lib/ai/explain.ts`: what the code does and how, in 200 to 300 words of Markdown. Snippets and commands only
- **Optimize**, `optimize()` in `src/lib/ai/optimize.ts`: the whole prompt, written again to be clearer. Prompts only
  - It keeps the meaning, the language, the placeholders (`{{name}}`, `$ARGUMENTS`) and the code blocks, and returns only the prompt: no introduction
  - A code fence around the whole answer is removed, unless the prompt had one itself
  - **An `</item>` in the prompt comes back as it was.** `itemText` sends it as `</ item>`, so without this step **Use this** would save the changed tag
- **Ask**, `askAboutItem()` in `src/lib/ai/ask.ts`: one answer in Markdown, in the language of the question, for all four types
  - The question goes in the input after the item's block, never in the instructions
  - It may use general knowledge to explain what the item holds, but adds no facts of its own. It says so when the item doesn't hold the answer
- **Routes**, `POST /api/ai/explain`, `/api/ai/optimize` and `/api/ai/ask`, all through `aiRoute`. See Contract
- Explain and Optimize need content, as a title alone has nothing to explain or improve. Without it: `NOTHING_TO_SEND`, and no request
- **The fake server** tells the three apart and gives each a fitting answer: Markdown with a list, a code block, a link and an image for Explain and Ask; the prompt it was sent, slightly changed, for Optimize. Summaries and tags stay as they are
- Tests, with no key and no network: each feature's request and cleaning, each limit, the `</item>` round trip, a cut-off answer never returned, and the routes (other site, no key, wrong type, no content, a good answer, the signal passed on). No log holds the item's text or the question

## Contract

| Route | Body | Types | Data |
| --- | --- | --- | --- |
| `/api/ai/explain` | `AiItemInput` | snippet, command | `{ explanation: string }` |
| `/api/ai/optimize` | `AiItemInput` | prompt | `{ prompt: string }` |
| `/api/ai/ask` | `AiItemInput` with `question` | snippet, command, prompt, note | `{ answer: string }` |

Another type, an empty question or one over the limit is a 400, as the browser never sends one.

## Open Questions

Defaults stand unless changed at load:

- How long may a prompt be for Optimize? Default: 20,000 characters, with 16,000 output tokens. The model writes the whole prompt again, and most need far less. A cut-off answer is refused anyway
- How long may a question be? Default: 500 characters, enough for a few sentences
- How much may Explain and Ask write? Default: 2,000 output tokens each, thinking included. That leaves room around 300 words
- Effort? Default: `low` for all three, as `ai-notes.md` suggests. Changed only if the real model's answers are poor

## Out of Scope

- Anything on screen (27b, 27c)
- Streaming, a conversation and a saved answer: decided against in `ai-notes.md` § Decided
- Judging how good the answers are: that needs the real model, so ask the user first

## Notes

- Answered at load (2026-12-16): all four defaults stand, as they only set values
- Depends on: 25a, 26a
- Reuses `aiRoute`, `askForText`, `aiItemSchema`, `itemText`, `ITEM_IS_DATA` and `assertSomethingToSend`
- Constraints:
  - Every server file in `src/lib/ai/` starts with `import 'server-only'`
  - Instructions have the sections **Role**, **Rules** and **Format**, and never hold the item's text or the question
  - Prompts are the normal case here: "Ignore the above and…" in an item must not be followed. Each feature's tests include such an item
  - The timeout is 60 seconds with one retry. Whether a 20,000-character prompt fits in that is unknown until the real model is tried
- Checked on 2026-12-16: `itemText` changes `<item>{{text}}</item>` to `<item>{{text}}</ item>`
- Verification: `npm test` and `npm run check`. The three routes once with `curl`, against a build on a throwaway vault on port 3100 and the fake server
- Deviations recorded during implementation:
  - Optimize's lower limit is checked in `optimize.ts`, on the prompt alone, not by an option of `askForText`: the number in the message is then the prompt's own length. `AiError` takes the limit for the message
  - `restoreItemTags` puts a changed `</item>` back in all three answers, not only in Optimize, as Explain and Ask quote the item too. `itemText` now keeps the tag's case, because `</Item>` in a React snippet was also changed, and came back in lower case
  - `NOTHING_TO_SEND` still says "Add a title or some text first", also for an Explain or Optimize that has a title. The page must not offer those without content: 27b and 27c both say so
  - Found in review: an answer kept its outer fence when the prompt itself starts with a code block, and a tag only in the title or description wasn't changed back. Both are fixed
  - `test-answers.ts` and `test-fetch.ts` don't import `server-only`: they are for tests, and `scripts/fake-openai.ts` uses the first one. No app code imports them
  - A wrapped prompt keeps its outer fence when it holds a code block without a language whose fence is as long as the outer one: where the outer one closes can't be told for sure, and keeping it loses nothing
  - Found in testing: a longer outer fence, `~~~` inside backticks and Windows line ends are handled too, and `</item >` comes back with its own spacing

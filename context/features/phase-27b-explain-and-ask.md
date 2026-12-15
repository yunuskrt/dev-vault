# Phase 27b — Explain and Ask in the Drawer

## Status

Completed

## Goals

In the drawer's reading view, the user gets an explanation of code, or asks one question about the open item. Nothing is saved.

- **Explain** in the drawer's AI section, beside **Suggest tags** and **Summarize**, for snippets and commands that have content
- **Ask AI** in the same row, for snippets, commands, prompts and notes. A click opens a question field with an **Ask** button below the buttons; Enter sends too. **Ask** is off while the question is empty
- **The answer shows below the buttons** in one shared part, `AiAnswer.tsx`, with a heading, the text through `MarkdownContent`, **Copy** and **Close**. For Ask the heading is the question that was answered, so typing a new one doesn't change it
- A new question replaces the answer before it. Explain and Ask can both be open
- Requests go through `useAiSuggestion`, with its loading state, **Cancel**, focus and no-key message. Its `ask` takes `AiItemInput` only, so it gets a type for the body
- **An answer belongs to the item's text.** `aiTextKey` already drops it when the text changes or another item opens, and keeps it after Pin, Favorite and a saved tag. Closing the drawer drops it, with the question
- Without a key, **Ask AI** explains how to add one at once, before the user types a question
- Keyboard: the question field gets the focus when it opens. After **Close** the focus goes back to **Explain**, or to the question field

## Layout

```text
AI
[Suggest tags] [Summarize] [Explain] [Ask AI]

[ What does the delay do?            ] [Ask]

┌──────────────────────────────────────────┐
│ What does the delay do?   [Copy] [Close] │
│ It sets how long the hook waits before…  │
└──────────────────────────────────────────┘
```

## States

| State | What shows |
| --- | --- |
| Idle | The buttons |
| Question open | The field and **Ask**, off until something is typed |
| Asking | "Explaining…" or "Asking…", the button disabled, **Cancel**. The question can't be edited |
| Answer | The answer with **Copy** and **Close**. "Explanation ready." or "Answer ready." is read out |
| Failed | The code's message, and **Try again** where a second try can help. The question stays |
| No key | How to add one; no field and no request |

- 375px: the buttons wrap, the field takes the full width with **Ask** below it, and wide code scrolls inside its own box. Every button is at least 44px high on touch

## Open Questions

Defaults stand unless changed at load:

- One line or a text box for the question? Default: one line. Enter then sends it in every browser, and 500 characters is enough for one question

## Out of Scope

- Optimize (27c)
- The New Item and edit forms: these answers are for reading an item, not for writing one
- Keeping old questions, or saving an answer into the item. **Copy** is there for that

## Notes

- Depends on: 27a
- Answered by the user on 2026-12-16: the question is one line, so Enter sends it in every browser
- Decided by the user on 2026-12-16: the answers show in the AI section, not in a tab beside the code
- Constraints:
  - One component per file. The new parts go in `item-drawer/ai-suggestions/`. `AiSuggestions.tsx` already holds two features, so each new one brings its own file for status and result
  - An answer is untrusted text, shown only through `MarkdownContent`. It already shows images as links, so an answer can't make the browser load an address
  - New messages go in `src/lib/ai-messages.ts`
- Verification:
  - **A throwaway vault** on port 3100 with the fake server; never the user's vault
  - Every state above, for all four types. Links, images and files show no AI section. A snippet without content shows no Explain
  - Another item opened mid-request, Cancel, a second question, a pinned item with an answer open, and no key
  - 375px with touch, 1280px, light mode, keyboard only, no console errors
  - `git status` in the vault is unchanged afterwards
  - `npm run check` passes
- Deviations recorded during implementation:
  - `useAiSuggestion` also gives `checkKey`, so **Ask AI** can explain a missing key without a request. The field, its request and its focus are in a new hook, `useAskItem`
  - **Ask AI** is disabled while a question runs too, not only **Ask**. With the field already open, a click on it only moves the focus to the field; it has no way to close of its own, and goes with the drawer, **Edit** or a change to the item's text
  - **Try again** sends the question that failed, even when the field was edited since. **Ask** sends the edited one
  - After an answer the focus goes to **Ask**, not to the field, so a phone's keyboard doesn't cover the answer
  - Found in testing: opening **Edit** drops the answers and the question, even when the edit is cancelled, as the form takes the reading view's place. Tag and summary suggestions already did the same
  - Found in review: a new answer could arrive almost out of sight, so it's scrolled into view (`useShowOnArrival`), unless the user is typing. A question cut at 500 characters says so, and headings inside an answer start at level 5, under its title

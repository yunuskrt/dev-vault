# Phase 26b — AI Suggestions in the Drawer

## Status

Completed

## Goals

In the drawer's reading view, the user asks for tags or a summary, sees them, and saves only what they accept.

- **An AI part in the drawer**, below the item's tags, for snippets, commands, prompts and notes: **Suggest tags** and **Summarize**. Not shown for links, images and files, nor while editing
- Each request goes through `useAiRequest`, from 25b, with a loading state and **Cancel**
- **Tags:** each suggestion is a chip with **Accept** and **Reject**. **Save tags** adds every accepted one in one `updateItem`, with the `revision` the drawer has. Rejected chips go away
- **Summary:** with no description, the suggestion shows with **Use as description**. With one, both show, the current and the suggested, with **Use suggested** and **Keep current**
- Saving goes through `updateItem`, so the item is saved but not committed, as with any edit. A save that finds the item changed says so, and the suggestions stay
- **A result belongs to the item and its revision.** Another item, an edit or a refresh with a new revision drops it
- A message for each `AiErrorCode` in a live region. Without a key the button still shows, and the click says how to add one, without a request
- Keyboard: every chip action and button reachable; focus never lost when a chip or the panel goes away

## States

| State | What shows |
| --- | --- |
| Idle | **Suggest tags** and **Summarize** |
| Asking | "Suggesting tags…" or "Summarizing…", the button disabled, **Cancel** |
| Tags | A chip per tag with Accept and Reject; **Save tags** once one is accepted |
| No new tags | "No new tags to suggest." |
| Summary | The suggestion, alone or beside the current description |
| Saving | The buttons disabled, "Saving…" |
| Saved | The new tags or description in the drawer; the suggestions gone |
| Failed | The code's message; Try again |

- 375px: the buttons wrap; every button and chip action is at least 44px high on touch

## Open Questions

Defaults stand unless changed at load:

- Show the buttons without a key? Default: yes, and a click explains how to add one. Hiding them hides that AI exists at all
- Accept tag by tag, or all at once? Default: choose each, then **Save tags** once. A save checks the revision, so saving tag by tag would fail on the second

## Out of Scope

- The forms (26c)
- Committing: the item stays uncommitted, as after any edit
- Explain, Optimize and Ask (27)

## Notes

- Answered at load (2026-12-15): both defaults stand
- Depends on: 26a
- Constraints:
  - One component per file; parts of the AI part go in `item-drawer/ai-suggestions/`
  - No vault, Git or `openai` code in the browser; the boundary test passes
  - An answer is untrusted text: shown as plain text, never as HTML
- Verification:
  - **A throwaway vault** on port 3100 with the fake server; never the user's vault
  - Each state above; save tags and a summary, then read the file back from disk and check `git status` shows it uncommitted
  - A save after the file changed on disk; another item opened mid-request; no key
  - 375px with touch, 1280px, light mode, keyboard only, no console errors, on a build and on `next dev` from a repo copy
  - `npm run check` passes
- **Deviations recorded during implementation:**
  - The layout reads the key; `HasAiKeyContext` gives `hasAiKey` to the drawer
  - `AI_NO_KEY_MESSAGE` moved to `src/lib/messages.ts`, for server and browser
  - No description: **Dismiss** beside **Use as description**, to clear it
  - **Try again** only for failures a retry can mend (`AI_RETRY_CODES`)
  - A changed item: "Reload the page to see the change"; no Save anyway
  - Review: keyed by the item's text (`aiTextKey`), not its revision
  - So a save, Pin or Favorite keeps the other suggestion; an edit drops it
  - Review: no key shows each button's message; `TOUCH_SIZE` in `lib/touch.ts`
  - `AiSuggestions.tsx` in `item-drawer/`; `TagChip` in `tag-suggestions/`
  - Accept is a toggle (`aria-pressed`); `aiInputFromItem`, `mergeTags` in `lib/ai-item.ts`

# Phase 27c — Optimize a Prompt in the Drawer

## Status

Completed

## Goals

In the drawer's reading view, the user gets an improved version of a prompt, compares it with their own, and saves it only if they choose to.

- **Optimize** in the drawer's AI section, for prompts that have content
- **Both versions**, in tabs inside the AI section: **Optimized**, shown first, and **Original**. As plain text with its line breaks, not as formatted Markdown, because that is what gets saved
- **Use this** saves the optimized text as the content, through `useSuggestionSave` and `updateItem`, with the `revision` the drawer has. **Keep original** closes the part and changes nothing. **Copy** copies the version on screen
- The save isn't committed, as with any edit
- **An edit made meanwhile is never lost.** If the file changed on disk, the save is refused with the message tags and summaries use, and the optimized text stays with its **Copy**
- When the model returns the prompt unchanged, the line says "No changes to suggest." and there is nothing to save
- **The focus survives Use this.** The new content changes `aiTextKey`, so the whole AI section is replaced and can't move the focus itself. The focus must still end on **Optimize**

## Layout

```text
AI
[Suggest tags] [Summarize] [Optimize] [Ask AI]

[Optimized] [Original]
┌──────────────────────────────────────────┐
│ You are a senior reviewer. Review the…   │
└──────────────────────────────────────────┘
[Use this] [Keep original] [Copy]
```

## States

| State | What shows |
| --- | --- |
| Idle | **Optimize** |
| Asking | "Optimizing…", the button disabled, **Cancel** |
| Result | The two tabs, **Use this**, **Keep original**, **Copy** |
| No change | "No changes to suggest." |
| Too long | The limit for Optimize, 20,000 characters, not the general one |
| Saving | The buttons disabled, "Saving…" |
| Saved | The new prompt in the drawer, a toast, and the AI section back to idle |
| Failed | The code's message, and **Try again** where a second try can help |

- 375px: a long prompt scrolls inside its box, so **Use this** stays within reach. Every button and tab is at least 44px high on touch

## Open Questions

Defaults stand unless changed at load:

- Optimize in the New Item and edit forms too? Default: no, only in the drawer. It can be added later, as tags and summaries were
- An Undo after **Use this**? Default: no. The user has just seen both versions, and **Original** can be copied first. But a prompt that was never committed can't be brought back from Git

## Out of Scope

- Showing the differences line by line
- Optimizing notes, snippets or commands

## Notes

- Depends on: 27a, 27b
- Answered by the user on 2026-12-16: Optimize is only in the drawer, not in the forms, and **Use this** has no Undo
- Decided earlier: the user sees both versions, and an answer that was cut off never replaces a prompt (`ai-notes.md`). 27a refuses such an answer, so it never reaches the browser
- Constraints:
  - One component per file; the new parts go in `item-drawer/ai-suggestions/`
  - `SuggestionPatch` in `useSuggestionSave.ts` allows only tags or a description today, so it gains `content`
  - The result is scrolled into view with `useShowOnArrival`, as 27b found that an answer can arrive out of sight
  - After **Use this**, the other open answers and the tags not yet saved go away too, as they were made from the old text
- Verification:
  - **A throwaway vault** on port 3100 with the fake server; never the user's vault
  - Every state above. After **Use this**, read the file on disk: the new content, the other fields unchanged, and `git status` shows it uncommitted
  - A prompt with `</item>`, `{{placeholders}}` and a code block in it, saved and compared with the file
  - A save after the file changed on disk, a pinned item and then **Use this**, another item opened mid-request, Cancel, and no key
  - 375px with touch, 1280px, light mode, keyboard only, no console errors
  - `npm run check` passes
- Deviations recorded during implementation:
  - The focus after **Use this** is moved by `ItemDrawer`, which outlives the AI section: it gets the button's id through `onContentSaved`
  - "Unchanged" ignores line endings and space at the start and end, as the model's answer is trimmed
  - **Copy** is disabled while saving too, like the other two buttons
  - Found in testing: the message of a refused save arrived almost out of sight, below the buttons, so it's scrolled into view. Tags and summaries had the same fault, so all three now share one `SaveStatus`
  - Found in review: after the drawer closed during a save, the next prompt opened with the focus on **Optimize**, and a refused save said nothing. `useSuggestionSave` now moves the focus only while its item is open, and otherwise shows the refusal as a toast. This covers tags and summaries too

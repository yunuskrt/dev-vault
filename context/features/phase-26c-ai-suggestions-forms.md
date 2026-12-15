# Phase 26c — AI Suggestions in the Forms

## Status

Completed

## Goals

The same suggestions in New Item and in the drawer's edit form, from the text in the form. Accepting fills the field; nothing is saved until the form is.

- **Suggest** beside the Tags field and **Summarize** beside Description, in `ItemForm`, for snippets, commands, prompts and notes. Changing the type to another hides them and drops what was suggested
- The request sends the form's current text, not what is on disk
- **Tags:** chips with Accept and Reject, as in 26b. Accepting adds the tag to the field's text; nothing is saved
- **Summary:** fills an empty description. With one already, both show, and the user chooses
- A suggestion is dropped when the title or the content changes after it was made
- Accepting changes the form, so it counts as unsaved: leaving asks first, as it does now
- While the form saves, the buttons are disabled; a request still running is cancelled when the form closes
- Reuse 26b's chip and summary parts. A part both use moves up to `src/components/dashboard/ai-suggestions/`

## States

The same as 26b, without Saving and Saved: accepting is instant, and the form's own Save does the rest.

- 375px in the New Item dialog: the buttons and chips wrap, at least 44px high on touch

## Out of Scope

- Saving or committing from the suggestions: the form's Save does that
- Explain, Optimize and Ask (27)

## Notes

- Depends on: 26a, 26b
- Constraints:
  - The form's values stay the only state of the form: accepting calls its `onChange`
  - One component per file; the template wins over the linter
- Verification:
  - **A throwaway vault** on port 3100 with the fake server
  - New Item: type a note, suggest tags and a summary, accept some, save; read the file back from disk
  - Edit: the same on an item with a description, choosing each way
  - Change the type and the text after suggesting; close the form mid-request
  - 375px with touch, 1280px, light mode, keyboard only, no console errors. `npm run check` passes
- **Deviations recorded during implementation:**
  - `useAiSuggestion`: request, no key and focus, shared by drawer and forms
  - Shared in `dashboard/ai-suggestions/`: `AiButton`, `AiRequestStatus`
  - Also `TagChipList` (with `TagChip`) and `SummaryChoice`; lines in `ai-messages.ts`
  - The form's button reads **Suggest tags**, not **Suggest**
  - Empty description: filled on **Use as description**, as in the drawer
  - In the form, Accept adds the tag and removes its chip; focus moves on
  - `FormField` gets `action` (by the label) and `footer` (under the field)
  - Typing in title or content, or a type change, cancels both suggestions
  - `aiInputFromForm` and `addTagToText` in `lib/ai-item.ts`
  - Review: the form hides **Current**, as its own field shows it just above

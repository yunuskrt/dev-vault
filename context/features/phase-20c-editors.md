# Phase 20c — Code and Markdown Editors

## Status

Completed

## Goals

Code editor, for snippets and commands:

- `item-form/CodeEditor.tsx` with CodeMirror 6: colours, line numbers, automatic indentation, brackets, undo and search
- It is loaded when a form with code opens, never with the page. Each language is loaded when it is chosen
- A new language changes the colours at once, without losing the text, the cursor or undo
- The colours match the drawer's, in light and dark. The text has the same size as the code in the drawer
- It grows with the text up to about 400px and then scrolls

Markdown editor, for prompts and notes:

- `item-form/MarkdownEditor.tsx`: the text box from 20a with **Write** and **Preview** tabs, starting on Write. Add shadcn `tabs`
- Preview uses the drawer's `MarkdownView`, with the same limit for very long text. Both tabs have the same height, so nothing jumps
- The text is saved exactly as it was typed
- The text box grows with the text up to about 400px. The cursor and scroll position are kept when switching tabs

Both work in the create dialog and in the edit drawer.

Docs: the two editor rows in `context/project-overview.md` say what was chosen.

Tests: every language in our list is either found in CodeMirror's list or named as plain text.

## States

| State | What shows |
| --- | --- |
| Editor is loading | A box of the final size with the text in it, read-only. The other fields can be used |
| Editor failed to load | The plain text box from 20a, so writing and saving still work. No error |
| Language failed to load, or has no colours | The editor without colours |
| A language that isn't in our list, from a hand-written file | It is added to the list for this item, and stays unless the user changes it |
| Preview of an empty text | "Nothing to preview yet." |
| Saving | The editor is read-only |

- The editor has the label "Content" for screen readers, and messages under the field belong to it as in 20a
- 375px: typing, selecting and scrolling work by touch. Long lines scroll inside the editor, never the page

## Open Questions

Answered on 2026-12-14, before the specs were written:

- Which code editor? **CodeMirror 6**. It works on phones, needs no web workers, and is about an eighth of the size. Numbers are in Notes
- Which Markdown editor? **A text box with a preview**. Tiptap can rewrite the Markdown on save, which adds noise to every diff

Answered at load on 2026-12-14. One default changed:

- What does Tab do in the code editor? **It indents**. Escape followed by Tab leaves the editor, so nobody gets stuck. A short line under the editor says so. In the Markdown text box Tab moves on, as in every text box
- Wrap long lines in the code editor? **No**, the same as in the drawer. Phase 37 makes it a setting
- Suggestions while typing? **On**, changed at load. The default was off, as they get in the way in short snippets. Escape first closes an open list of suggestions
- Buttons for bold, lists and links above the Markdown text? **No**. They aren't in the roadmap

## Out of Scope

- Font size, tab size, wrapping and other settings: phase 37. CodeMirror has no minimap of its own, so that setting needs a decision there
- Checking code for errors, and formatting it
- Colours in the Markdown text box
- AI actions in the editors: phases 25 to 27

## Notes

- Depends on: 20a and 20b. The editors replace the content field and change nothing else
- New packages: `codemirror`, `@codemirror/state`, `@codemirror/view`, `@codemirror/commands`, `@codemirror/language` and `@codemirror/language-data`. No React wrapper: it adds packages for what one component with an effect can do
- Measured on 2026-12-14 with esbuild, both minified and gzipped, without the parts that load later: CodeMirror with the basic setup is about 143KB, Monaco 0.58 with everything in it about 1.1MB. Monaco can be trimmed, but its README says it isn't supported in mobile browsers
- Checked the same day: of 31 common languages, `@codemirror/language-data` has no colours for `graphql`. The drawer does colour it, so it stays in our list
- `LanguageDescription.load()` gets a language on demand, and a `Compartment` changes it in a running editor (CodeMirror reference, 2026-12-14)
- Escape also closes the dialog and the drawer. In the code editor the first Escape only frees Tab, and the next one closes. Radix listens before the editor does, so check `onEscapeKeyDown`
- Constraints:
  - Nothing comes from a CDN: the app must work offline
  - React must not set the whole text again on each key press, or the cursor jumps and undo breaks
  - The drawer keeps showing code with `shiki`. The editor is only for editing
- Verification:
  - **This phase writes: use a throwaway vault**, never the user's own
  - Open the dashboard and look at the network list: no CodeMirror file until a form with code opens
  - Go offline from the internet, with a fresh browser profile: both editors work
  - Block the editor's file: the plain text box shows, and saving works
  - Change the language while typing, then undo
  - Open and save items with tabs, empty first lines and long lines, without a change: `git diff` is empty
  - Paste 200,000 characters of code and of Markdown: typing stays smooth
  - Keyboard only, also leaving the code editor with Escape and Tab. 1280px and 375px with touch, light and dark, no console errors. `npm run check` passes

**Deviations recorded during implementation:**

- Two more direct packages: `@codemirror/autocomplete` for suggestions, and `@lezer/highlight` for the colour roles. Both came with `codemirror` already
- Words in the text are suggested in every language, next to what the language suggests itself. That is simpler than adding them only where a language has none
- Escape is caught by the editor on `window`, not in `onEscapeKeyDown`: preventing it there makes CodeMirror ignore the key (code-notes.md § Escape in the code editor)
- The colours are the drawer's GitHub palette, mapped onto CodeMirror's kinds of token. A few kinds, such as object properties, can differ from the drawer
- Cmd/Ctrl+Enter in the code editor saves, as elsewhere in the form, instead of adding a blank line
- The drawer's Markdown limit and fallback moved into `item-drawer/MarkdownContent.tsx`, used by the drawer and by Preview. The client-boundary test's expected chain gained that file
- A language from a hand-written file is kept on offer in the list for as long as the form is open

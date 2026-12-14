# Phase 37a — Editor Settings

## Status

Completed

## Goals

Settings, saved on this computer:

- `src/types/editor-settings.ts` and a Zod schema: font size (12 to 20), tab size (2, 4 or 8) and wrapping of long lines. Defaults: 14, 2, off, which is how 20c looks today
- `src/hooks/useEditorSettings.ts`: reads and saves them in the browser's storage, saved on change with no Save button. A value that is missing or wrong falls back to its default, field by field. A change in another tab shows here too
- They apply to the code editor in the form, its plain text stand-in, and the drawer's code, Markdown code blocks included

A settings page:

- `src/app/settings/page.tsx` with a **Code editor** section: font size as a select, tab size as three toggles, wrapping as a switch. Add shadcn `switch`
- A preview below the controls: the code editor with a short sample, which follows every change at once. What is typed in it is never saved
- **Reset to defaults**, and a line saying the settings are kept in this browser
- A **Settings** row at the bottom of the sidebar, above the Git panel, in the rail and in the mobile sheet too

Indentation in the code editor:

- `src/lib/code-editor/indent.ts`: finds how a text is indented, with tabs or with 2, 4 or 8 spaces
- New lines are indented the way the text already is. A text with no indentation yet uses the language's own rule, then the setting. Language rules: Python uses 4 spaces; Go and Makefile use a tab
- The tab size also sets how wide a tab character shows, in the editor and in the drawer

Tests: the schema's fallback for each field, and the indentation finder on tabs, 2, 4 and 8 spaces, mixed text, and text with no indentation.

## States

| State | What shows |
| --- | --- |
| Nothing saved yet | The defaults |
| A saved value is wrong, such as font size 99 | That field's default. The others keep their saved values |
| The browser can't save, such as a private window that refuses storage | Changes work until the tab closes, and a line under the section says so |
| The preview's editor fails to load | The plain text box from 20c, with the font size and tab size |
| Another tab changes a setting | This tab follows, an open editor included, without losing its text or cursor |

- 375px: the controls stack in one column, and the preview scrolls inside itself
- Every control has a label, and the page works with the keyboard alone

## Open Questions

Answered at load on 2026-12-14:

- Default tab size? **2**, because it is what 20c does today. Python, Go and Makefile follow their own rule anyway
- Wrap long lines by default? **No**, the same as the answer in 20c. Phase 37 only makes it a setting
- A minimap? **No**. CodeMirror has none of its own, and snippets are short
- Font size control? **A select from 12 to 20**, as a slider is harder to set exactly with the keyboard

## Out of Scope

- Colour themes: 37b
- The Markdown text box. Settings are for code only
- Code on the item cards. The cards keep their short preview as it is
- Settings saved in the vault, or other kinds of settings, such as the AI key in phase 25

## Notes

- Answered before this spec on 2026-12-14:
  - Saved on this computer, in the browser, not in the vault. Nothing shows as a change to commit
  - Changed on a `/settings` page, opened from the sidebar
  - The settings apply to the drawer's code too, so editing and reading look the same
- Depends on: 20c. The editor gains compartments for font size, tab size and wrapping, like its language one
- CodeMirror: `EditorState.tabSize`, `indentUnit` from `@codemirror/language`, and `EditorView.lineWrapping`. All three are in the packages 20c added, so no new package but shadcn `switch`
- The drawer's code is a `<pre>`: wrapping is `white-space: pre-wrap`, and tab width is CSS `tab-size`
- `useSyncExternalStore` reads the storage. The server doesn't know the settings, so a page that opens on an item may show the default size for a moment. Accept it, unless it is visible in a normal page load
- Constraints:
  - No vault, filesystem or Git code: this phase is browser only. The client-boundary test must keep passing as it is
  - The editor must not be rebuilt on a change: reconfigure it, or the text, cursor and undo are lost
  - Inline styles only for values known at run time, such as the font size
- Verification:
  - The settings never write to a vault. Still, run against a throwaway vault, as the forms in it save
  - Change each setting and watch the preview, then the form and the drawer in another tab
  - Edit an item indented with 4 spaces while the setting is 2: Enter after a line that opens a block indents by 4
  - Open and save an item with tabs without a change: `git diff` is empty
  - Put a wrong value in the storage by hand, and block storage: the page still works
  - 1280px and 375px, keyboard only, no console errors. `npm run check` passes
- **Deviations recorded during implementation**:
  - The schema is in `src/lib/editor-settings.ts` and uses `zod/mini`, the small build of Zod. No page loaded Zod in the browser before. The file it is in is about 16KB gzipped
  - Indentation is found again after every change, not only when the editor opens, so code pasted into a new item keeps its own. Only the first 1,000 lines are read
  - The preview's sample is indented with the chosen tab size until something is typed. Otherwise a new tab size would change nothing on screen, as the editor follows the text
  - The code fields take a `label`, as the preview is a second editor with another name. The Tab hint moved to `src/lib/messages.ts`
  - Reloading the settings page shows the defaults for about 25 ms before the saved values. Opening it from the sidebar doesn't. Accepted
  - Added in testing: in the collapsed sidebar a link was only an icon, with no name for screen readers. All of its links have one now, not only Settings
  - Known and left: CodeMirror logs "Measure loop restarted" when the font size and wrapping change together on a text of thousands of lines. It still draws the text correctly
  - Found in the review: Reset puts the preview's sample back too. After typing in it, a new tab size changed nothing there
  - Found in the review: the hint under Tab size names only Python and Go, as Makefile isn't in our language list. Its rule stays, for hand-written files
  - Found in the review: after a refused save, a change in another tab is always read again

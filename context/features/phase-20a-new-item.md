# Phase 20a — New Item

## Status

Completed

## Goals

The form, shared with 20b:

- `src/components/dashboard/item-form/`: one file per field, and `ItemForm.tsx`, which puts them together for a type. See § Layout. The content is a plain text box until 20c
- `src/types/item-form.ts` and `src/lib/item-form.ts`: the values of the form as strings, the empty values for a type, and the check that turns them into the action's input or into one message per field
- Tags are one text field, separated by commas. Spaces around a tag, a leading `#`, empty tags and repeated tags are removed. `React` and `react` count as the same tag, and the first one stays
- Language is a list of about 30 in `src/lib/languages.ts`, with "Plain text" first and chosen by default. The saved value is the name that the drawer's colours already use, for example `typescript`
- Add shadcn `textarea` and `label` to `src/components/ui/`

Create:

- `NewItemDialog.tsx`, once in `DashboardShell`. **New Item** in the sidebar opens it with a type choice: snippet, prompt, note, command or link. The first one is Snippet
- The button on a type page opens the same dialog with that type chosen. Both buttons reach it through a React context
- The type pages for images and files show no New button until phase 21. Today it does nothing on click
- Changing the type keeps what was typed in the fields that both types have
- Save creates the item, closes the dialog and says `Created "Title"` with an **Open** button, which opens the item in the drawer from any page

Unsaved text:

- Closing with text in the form asks first: "Discard this item?". Escape, the close button, a click outside and Cancel all ask. `DiscardDialog.tsx` is used again in 20b
- Closing or reloading the browser tab asks too, with the browser's own question. An empty form never asks

On the server:

- A link's address must start with `http://` or `https://`, checked in the form and in the `createItem` and `updateItem` actions with `isWebUrl`. The schema for files stays as it is, or a link already in a vault would stop loading
- An address without `http://` or `https://`, such as `example.com`, gets `https://` in front when the field loses the focus
- A long text must reach the server. See Notes

Tests: the form check for each type, the tags, the address check in both actions, and that a link item with a `javascript:` address still loads from a file.

## Layout

| Type | Fields, in this order |
| --- | --- |
| All | Type (create only), Title, Description |
| Snippet, Command | Language, Content |
| Prompt, Note | Content |
| Link | Address |
| All | Tags |

- The fields scroll. The title of the dialog, and Cancel and Save at the bottom, stay in view
- 1280px: about 640px wide. 375px: the full width, with the fields below each other
- Text in the fields is at least 16px on a phone, or Safari zooms in on a tap

## States

| State | What shows |
| --- | --- |
| Empty form | Save is enabled. It doesn't guess what is missing until it is pressed |
| A field is wrong | A message under that field. The focus goes to the first wrong field, and nothing is sent |
| Saving | "Saving…" with a spinner. The fields and both buttons are disabled, and the dialog can't close |
| Failed | The reason above the buttons, read out by screen readers. The text stays in the form |
| Can't reach DevVault | The same, with `UNREACHABLE_MESSAGE` |
| Content is too long | "This is too long to save." under Content, before anything is sent |

- Required: the title, and the address of a link. Empty content is allowed, as a vault can have empty files
- Focus: on the title when the dialog opens. After closing it goes back to the button that opened it. On a phone the sidebar has closed by then, so it goes to the menu button
- Cmd+Enter or Ctrl+Enter saves from any field

## Open Questions

Answered on 2026-12-14:

- Where to create and edit? **A dialog for new items, the drawer for edits**
- After saving, open the new item or stay? **Stay**, with Open in the toast. Several items can then be added one after another
- Suggest tags that are already in the vault? **No**. It isn't in the roadmap; plain text first

Defaults that stood at load:

- Keep the unsaved text for later instead of asking? **No**. It needs a place to store drafts
- Favorite and Pin in the form? **No**. They are one click in the drawer

## Out of Scope

- Editing an item: 20b. Code and Markdown editors: 20c
- Images and files: phase 21. Choosing collections: phase 22
- Filling the form from pasted text: not planned

## Notes

- Depends on: 18a for the drawer, 19a for the toasts and the focus rules
- Already there: the `createItem` action and its checks, `isWebUrl`, `useItemParam`, shadcn `dialog`, `select`, `input` and `alert-dialog`
- Checked on 2026-12-14: `createItem` saves `javascript:alert(1)` as an address, and saves `[a, a, A]` as tags. Without a language a snippet is refused with "`language` is missing", so the form always sends one
- **The size limit:** the action allows 1,000,000 characters, but Next.js refuses more than 1MB per request, and letters such as `ş` count as two bytes. Raise `experimental.serverActions.bodySizeLimit` in `next.config.ts` so that a text at our own limit arrives
- Open in the toast needs a full address, such as `/items/snippet?item=…`. The page the user is on may not list the new item
- Constraints:
  - Plain React state, no form library
  - The dialog must not be in the sidebar: the sidebar is on the page twice
  - On a phone, close the sidebar before opening the dialog. Two dialogs fight for the focus
  - Copy the shadcn files by hand with our `cn`. `shadcn add` wanted to overwrite `button.tsx` in 19b
- Verification:
  - **This phase writes: use a throwaway vault with `git init`**, never the user's own
  - Create one item of each of the five types. Read the files, and check the counts in the sidebar
  - Create two items with the same title, and one titled `日本語`: each gets its own file
  - Try `javascript:alert(1)`, `file:///etc/passwd` and `example.com` as an address. Call the action without the form too
  - Save 1,000,000 characters with Turkish letters. Then one more: the message shows and nothing is sent
  - Close with text in each way: button, Escape, click outside, Cancel, reload. Back must not lose the text without a question
  - Make a save fail with a held `.git/index.lock`, and stop the server during a save: the text is still there
  - Keyboard only, 1280px and 375px, light and dark, no console errors. `npm run check` passes
- **Deviations recorded during implementation:**
  - Limits moved to `src/lib/item-limits.ts`, so the form and the actions refuse the same input
  - `bodySizeLimit` is `4mb`: 1,000,000 characters at up to 3 bytes each (`日`), plus JSON
  - Changing the type empties the fields the new type doesn't have, so hidden text is never sent or asked about
  - Save also adds `https://` to an address: Cmd+Enter from the field saves without a blur
  - Plain Enter doesn't save, as it would in the tags field by mistake. Only Save and Cmd/Ctrl+Enter do
  - The type choice says "URL", as the sidebar does. The field is "Address"
  - A held `.git/index.lock` can't make a save fail since Fix Git Lock: the file is written, staging waits for Commit. A read-only folder was used for the failure
  - One 1,000,000-letter word with no spaces takes the browser seconds to wrap in any text box. Text with spaces and lines takes 0.2 s
  - A field's message goes as soon as its value changes, not at the next Save. Found in the UI review
  - Left for a later fix, as they are app-wide: touch targets under 44px at 375px, and Tab reaching Cancel before Save on a phone

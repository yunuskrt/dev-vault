# Fix — The Drawer's Collection Link Loses Unsaved Edits

## Status

Completed

## Goals

While an item is edited in the drawer, its header still shows the item's collections as links (`src/components/dashboard/item-drawer/ItemHeader.tsx`). A click on one leaves for the collection page at once, and the unsaved edits are gone without a question. Escape, Back, the close button and Cancel all ask first, with "Discard your changes?".

- **A collection link asks first** when the form has unsaved changes, with the same `DiscardDialog` as Escape and Back. **Discard** goes to the collection page; **Keep editing** stays, with the text and the focus where they were
- **No question without changes:** an open but untouched form leaves at once, as today
- **Nothing while saving:** a click during a save does nothing, as Escape and the close button do
- **A middle click and Ctrl+click** still open the page in a new tab, with no question: nothing is lost
- After **Discard** the page change goes through `useNavigate` as before (28b): with the server stopped, the toast shows and the drawer stays. The form is then gone, as it was discarded
- **The command palette**, if a page chosen there over the drawer loses the edits (checked at start): it asks the same question
- No unit test: the change is in components, which are checked in the browser (`context/coding-standards.md` § Testing)

## Open Questions

- **The command palette.** Cmd+K opens it over the drawer, and a page chosen there may leave the same way. Default: check it at start, and if it loses the edits, cover it in this fix with the same question
  - **Answered by the user on 2026-12-16:** check it and cover it

## Notes

- Reported by the user on 2026-12-16, and kept as a fix of its own outside the phases
- How the drawer asks today (`ItemDrawer.tsx`): `isDirty` and `isSaving` from `useItemEdit`, a `LeaveAction` of `cancel`, `close` or `back`, and `discard()` acting on it. A link adds a fourth action that keeps its address
- `AppLink` sends a plain click to `push` through `onNavigate`; a middle click and Ctrl+click never reach it. So the question fits there, before `push`
- Before leaving after **Discard**, `backGuard.release()` must run, as for Close and Back, or the Back guard stays armed on the next page
- **Deviations recorded during implementation:**
  - The command palette needs no question: it never opens while a dialog is open, the drawer included (`usePaletteDialog`, `OPEN_LAYER`). Checked on a build: Cmd+K over the edit form opens nothing
  - `AppLink` takes an `onLeave` that gets the page change to run, so the link keeps its own spinner after **Discard**. Not tried on a slow page
- Verification, on a throwaway vault on port 3100 (a save writes):
  - Edit an item that is in a collection, change the title, click the collection: the question shows. **Keep editing** keeps the text; **Discard** opens the collection page, and the file on disk is unchanged
  - Without a change: the link leaves at once
  - During a slow save: the click does nothing
  - Ctrl+click: a new tab, no question, the form keeps its text
  - **Discard** with the server stopped: the toast, and the page stays
  - Back after **Discard** returns as it does after Close
  - Keyboard only: Enter on the link asks too, and the focus comes back after **Keep editing**
  - 375px with touch and 1280px, no console errors
  - `npm run check` passes

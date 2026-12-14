# Phase 20b — Edit Item

## Status

Completed

## Goals

Edit in the drawer:

- An **Edit** button in the action bar, after Pin. It turns the drawer into the form from 20a, filled with the item. The type shows but can't change
- Cancel and Save replace the action bar and the Commit footer while editing
- Save sends only the fields that changed. Without a change it just leaves the form
- After a save the drawer shows the new version, and a toast says `Saved "Title"`. A new title renames the file, but the id and the address stay
- Images and files get the form without content: title, description and tags. A new file for an item is phase 21

Unsaved changes:

- Cancel, Escape, the close button, a click outside and Back ask first, with the dialog from 20a and the text "Discard your changes?". Without a change nothing asks
- A refresh of the page in the background never resets the form. Nor does it take the form away when the item has been deleted in the meantime

What a save must not destroy:

- **Changes made elsewhere.** If the file has changed since the form opened, for example in another program or by a sync, the save is refused and the user decides. See § Contract
- **Frontmatter the app doesn't know.** A save today removes keys that the user added by hand. They must stay, after the known ones
- **Text below a link.** A link file can have a body, and a save today deletes it. It must stay. Favorite and Pin have the same two faults and are fixed by the same change
- Clearing the description removes the key. Today it leaves `description: ""` in the file

Tests: the four cases above in `mutations.test.ts`, for an edit and for Favorite. Also clearing all the tags, and which fields count as changed.

## Contract

- `DashboardItem` gets `revision`: a short hash of the file's text, made when the vault is read
- `updateItem` takes an optional `revision`. If the file's hash is different, nothing is written and the result is an error with the code `ITEM_CHANGED`
- `ActionResult` carries that code, so the form doesn't have to compare the message. Other errors stay as they are
- Without `revision` the save goes through. That is **Save anyway**, and other callers don't change

## States

| State | What shows |
| --- | --- |
| Editing | The form, with the item's type in the header. The focus is on the title |
| Saving | "Saving…" with a spinner. The fields and buttons are disabled, and the drawer can't close |
| A field is wrong, or the save failed | As in 20a. The text stays in the form |
| Changed elsewhere | "This item changed since you opened it. Saving replaces those changes." with **Save anyway** and **Keep editing** |
| Deleted elsewhere | "That item no longer exists." above the buttons. The text stays, so it can be copied |
| In a merge conflict | The reason from the server: solve the conflict first |

- After Save or Cancel the focus goes to the Edit button
- 375px: the form uses the full drawer, and Cancel and Save stay in view. The action bar with five buttons still fits; Edit shows only its icon, like Delete

## Open Questions

Answered on 2026-12-14, before the specs were written:

- Edit in the drawer or full screen? **In the drawer**

Defaults confirmed at load on 2026-12-14:

- Fix the lost frontmatter and link text here, or in a separate fix? **Here**. Edit makes every item easy to save, so more files would be hit
- Show both versions side by side when the item changed elsewhere? **No**. A merge editor is under Deferred in `todo.md`; the last committed version is in Git
- Keep edit mode in the address? **No**. A reload then goes back to reading, after the browser's question

## Out of Scope

- Code and Markdown editors: 20c
- Changing the type or the id of an item
- Choosing collections: phase 22. The form doesn't touch them
- Older versions of an item: phase 35

## Notes

- Depends on: 20a for the form, its check and the discard dialog; 19b for the way the drawer closes while something is saving
- Already there: the `updateItem` action. It writes nothing when nothing changed, keeps the subfolder of a renamed file, and refuses a conflicted file
- Checked on 2026-12-14 in a temp vault: an edit of a link with `source: book` and the text "My own text" below it kept neither. An edit of a note kept an unknown collection id, and removed spaces at the end of the text
- Back can't be stopped, as the browser has already changed the address when the app hears of it. Put the item's history entry back, then ask. One Back press must still leave the page afterwards: `context/docs/code-notes.md` § Address and scroll
- The bytes of a file that isn't edited must stay the same: `code-notes.md` § Frontmatter. Update that section, as unknown keys are now kept
- Change "Full-screen item editor" in `context/project-overview.md` to the drawer
- Constraints:
  - The hash is only a hash. No path or file text goes to the browser with it
  - `MissingItem` must not replace the form
- Verification:
  - **This phase writes: use a throwaway vault with `git init`**, never the user's own
  - Edit each type and read `git diff`: only the changed lines, and `updatedAt`, are different
  - Change the title of an item in a subfolder: the file is renamed there, and a reload of the address still works
  - Edit a file in another program while the form is open, then save. Try both buttons. Do the same with a file that gets deleted, and one that gets into a conflict
  - Edit and favorite a link with a hand-written key and text below it
  - Leave in each way with and without changes: button, Escape, click outside, Cancel, Back, reload
  - Make a save fail, for example with a read-only folder: the text is still there. A held `.git/index.lock` no longer makes a save fail (Fix Git Lock)
  - Keyboard only, 1280px and 375px, light and dark, no console errors. `npm run check` passes

**Deviations recorded during implementation:**

- Back guard: a `popstate` listener added when `useBackGuard.ts` loads, imported by `DashboardShell`. A capture listener didn't work: on `window` listeners run in the order added (code-notes.md § Back with unsaved changes)
- Save checks only the changed fields, so an old fault elsewhere, such as a `javascript:` link, doesn't block an edit
- Save anyway sends only the edited fields, so a change made elsewhere to another field stays
- Keep editing hides the notice. The next Save is refused again until Save anyway or a fresh Edit
- `ITEM_CHANGED_MESSAGE` moved to `src/lib/messages.ts`, so the drawer can show it
- Unknown keys keep their value, not their YAML formatting or comments. The text below a link gets the usual blank line after `---`
- A read-only folder doesn't make a save fail, as the file is rewritten in place. The failure was tested with a read-only file
- The text below an image is kept as well as the text below a link, as an image has no content either
- Left as is: Edit pressed while a Favorite or Pin is still saving keeps the old hash, so Save says the item changed elsewhere. Save anyway works

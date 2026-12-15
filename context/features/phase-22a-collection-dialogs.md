# Phase 22a — Collection Dialogs

## Status

Completed

## Goals

- **New Collection** in the sidebar opens a dialog with a name and a description. It saves with `createCollection` from `src/actions/vault.ts`, then opens the new collection's page. The same button is in the header of `/collections` and in its empty state
- **Edit** and **Delete** in the card menu (`CollectionCardMenu.tsx`) work, and the collection's own page has both too
- **Edit** opens the same dialog, filled in, and saves with `updateCollection`. The id and the address stay the same when the name changes
- **Delete** asks first and says the items stay: "Delete React Patterns? Its 5 items stay in your vault." It uses `deleteCollection`. On the collection's own page, it then goes to `/collections`
- The collection's page shows its description under the name
- A collection whose id has a space or a letter such as `ö` opens its page. Every link to a collection goes through one helper that encodes the id: the sidebar, the cards and the drawer
- A toast after each save or delete, as items have

## States

| State | What shows |
| --- | --- |
| Saving | The button reads "Saving…", and the dialog can't be closed |
| A name left empty | "A name is required." under the field, and the focus moves there |
| The action fails | The message in the dialog, which stays open with what was typed |
| Closing with changes | "Discard this collection?", as the item forms ask |
| Deleting | The button reads "Deleting…" |
| No collections yet | The empty state on `/collections`, with **New collection** |

- 375px: the dialog fills the width, and the card menu opens by touch

## Open Questions

Answered at load on 2026-12-15. Every default stood:

- A second collection with the same name? Default: **refused**, with "A collection with that name already exists.", because the picker in 22b shows names, and two of one name can't be told apart. Letter case doesn't count
- Where do Edit and Delete go on the collection's page? Default: **a menu button next to the title**, the same menu as on the card

## Out of Scope

- Choosing an item's collections in its forms: 22b
- Favorite collections: favorites are items only
- Changing a collection's id, which is its file name

## Notes

- Depends on: none. The Server Actions and mutations for collections exist since phase 12 and have tests
- The dialog follows `NewItemDialog.tsx`: the same Discard dialog, the same leave warning, and Cmd+Enter to save
- `deleteCollection` rewrites every item in the collection, so a big one takes a moment
- Constraints:
  - No vault code in the browser: the dialog calls the actions only
  - A file in conflict refuses the save (`assertWritable`), and that message must show
- Verification:
  - **This phase writes: throwaway vault with `git init`**, never the user's own
  - Create, edit and delete from the sidebar, the card and the page. Read the files on disk, and the items of a deleted collection
  - Add a collection by hand with an id such as `my notes` or `görevler`, and open it from the sidebar and a card
  - A name used twice, an empty name, and a stopped server
  - 1280px and 375px, light mode, keyboard only, no console errors. `npm run check` passes

**Deviations recorded during implementation:**

- Measured on 2026-12-15: this Next.js gives the page its param still encoded, so `/collections/my%20notes` was a 404 even with an encoded link. `collectionIdFromParam` in `src/lib/collection-href.ts` decodes it, and `collectionHref` encodes every link
- Creating, editing and deleting a collection now wait in the same save queue as items. Without it, two creates could pass the name check together, and a delete could write over an item saved at the same moment
- The name is checked only when it changes, ignoring letter case, so two collections of one name written by hand can still be edited
- An empty description clears it, and a save that changes nothing writes nothing (`updateCollection`)
- The name and description rules moved to `src/lib/collection-input.ts`, shared by the actions and the dialog, as items share theirs
- `CollectionCardMenu` became `CollectionMenu`, as the page uses it too. `MainHeader` takes a description and actions
- Closing Edit with changes asks "Discard your changes?". "Discard this collection?" stays for a new one, as on Edit it reads like a delete
- A collection with no items says "It has no items." in the delete dialog

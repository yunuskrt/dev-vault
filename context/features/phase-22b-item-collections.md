# Phase 22b — Item Collections

## Status

Completed

## Goals

- A **Collections** field in the New Item form and in the drawer's edit form, for every type. It shows the chosen collections as chips, each with a button to take it away
- **Choose** next to the chips opens a pop-up (shadcn `Popover`, new) with a search box and a checkbox for each collection, sorted by name
- The forms save the choice as `collectionIds`. Items take it through `createItem` and `updateItem`, images and files through the upload route, which already reads it
- On a collection's page, **New Item** starts with that collection chosen
- The layout reads the collections once, as `{ id, name }`, and gives them to the forms, as it does with the sidebar
- Searching: `src/lib/collection-search.ts`, which ignores letter case, Turkish letters included (`İ`, `ı`), with tests
- Tests: the form values and the saved input with collections, an id that no collection has is kept on edit, and the search

## States

| State | What shows |
| --- | --- |
| No collections in the vault | "No collections yet." in the pop-up, and the field says it is optional |
| None chosen | Only **Choose** |
| A search with no match | "No collection matches." |
| Saving | The field is disabled with the rest of the form |

- 375px: the chips wrap, and the pop-up fits the screen

## Open Questions

Answered at load on 2026-12-15. Every default stood:

- On edit, an id in the item's file that no collection has (written by hand, or a deleted collection on another computer)? Default: **kept, and not shown**, as the edit form already keeps hand-written keys
- Does choosing a collection count as input, so that closing asks first? Default: **yes**, like a tag
- A collection for the files of an import (21d)? Default: **no**. It can be set in the drawer afterwards

## Out of Scope

- Creating a collection from the pop-up
- Changing the collections of many items at once
- Creating, editing and deleting collections: 22a

## Notes

- Depends on: 22a, so there are collections to choose and a dialog to make one
- The mutations already take `collectionIds` (`NewItemInput`, `NewAssetInput` and the update patch), and the action schemas allow it (`src/lib/item-input.ts`)
- The form's fields: `FORM_FIELDS` in `src/lib/item-form.ts`. The field goes after Tags
- Constraints:
  - No vault code in the browser: the list of collections comes from the server as plain data
  - The client-boundary test must still pass
- Verification:
  - **This phase writes: throwaway vault with `git init`**, never the user's own
  - Create a note, a snippet and an image with two collections each. Read their files on disk and open each collection's page
  - Edit one: take one collection away and add another. Check that an id written by hand stays in the file
  - New Item from a collection's page
  - 1280px and 375px with touch, light mode, keyboard only, no console errors. `npm run check` passes

**Deviations recorded during implementation:**

- The field is not in `FORM_FIELDS`, as it has no text and no error. `ItemForm` shows it after the other fields, Tags last among them, for every type
- The search ignores accents too, so `gor` finds `Görevler` (`foldForSearch`)
- The upload sends one `collectionIds` entry per id, not a comma list, as an id written by hand may hold a comma. The route reads them with `getAll`
- `npx shadcn add popover` imported `cn` from an npm package of that name and added it to `package.json`. Reverted; the file imports `@/lib/utils`
- New Item reads the address to know a collection's page (`collectionIdFromPath`), so the sidebar's button preselects it too, not only one on the page
- Chips follow the order of the list, by name, not the order in the file. Saving keeps the file's order and adds new ids at the end
- After a chip is removed, the focus moves to the next chip, or to **Choose**
- The pop-up is named "Choose collections", as it is a dialog of its own

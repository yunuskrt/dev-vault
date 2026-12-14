# Phase 21b — Upload Form

## Status

Completed

## Goals

- The New Item dialog gets two more types, **Image** and **File**, and the Images and Files pages get their New button
- `item-form/FileField.tsx`: an area to drop one file on, with a **Choose file** button in it. Once there is a file, it shows the name, the size and **Remove**; for an image also a preview
- `src/lib/file-types.ts`: the list of image and text file types, shared with the server's content types. No filesystem code, as the browser uses it
- Choosing a file fills an empty title with the file's name. A title that was typed stays
- `src/lib/upload-file.ts`: sends the file with its title, description and tags, and reports the progress. `fetch` can't report it, so this uses `XMLHttpRequest`
- A progress bar while the file is sent, with **Cancel upload**. At 100% it says "Saving…", and can't be cancelled any more
- After saving: the dialog closes, the page refreshes, and the toast has **Open**, the same as for the other types. The code for that is shared, not written twice
- A file over 25MB is refused before it is sent. Over 5MB a line says that it stays in the Git history for good, even after a delete

Tests: the form's check for both types, the file types, and the answers of `upload-file.ts` for success, refusal and no connection.

## Layout

| Type | Fields, in this order |
| --- | --- |
| Image, File | Type, File, Title, Description, Tags |

- 375px: the area is as wide as the form, and the button is the main way to choose, as a phone can't drop files

## States

| State | What shows |
| --- | --- |
| No file yet | "Drop a file here" and the button. Save says "Choose a file." under the area |
| A file is held over the area | The area is highlighted |
| Several files dropped | "Choose one file." until 21d |
| A folder dropped | "Folders can't be uploaded." |
| Not an image, with the type Image | "That isn't an image. Choose the type File for it." |
| The image can't be shown | Its name and size, and "No preview". It can still be saved |
| Too large, or empty | The reason under the area. The file isn't taken |
| Sending | The bar with the percentage, the fields disabled |
| Cancelled | The form as it was, with the file |
| Failed, or no connection | The reason above the buttons, as for the other types. The file and the text stay |

## Open Questions

Answered at load on 2026-12-15, all as the defaults:

- Which images count as Image? **PNG, JPEG, GIF, WebP, AVIF, SVG and ICO**, which every browser shows. HEIC from an iPhone can be saved as a File
- Paste a screenshot with Cmd+V? **No**, as it isn't in the roadmap. It can come later
- Drop a file anywhere on the page to open the form? **No**, only in the dialog

## Out of Scope

- Replacing the file of an item that exists: answered **no** on 2026-12-15. Upload the new one and delete the old
- Several files at once: 21d. Thumbnails, download and previews of saved files: 21c
- Making images smaller

## Notes

- Depends on: 21a
- Already there: the dialog, its discard questions and focus rules from 20a, and the route
- `ItemFormValues` holds strings only. The file is kept beside it, and counts as text to lose: closing asks, and so does closing the tab
- Changing the type from Image to File keeps the file. Changing to a text type drops it, as 20a does with fields the new type doesn't have
- A route handler doesn't refresh the page as a Server Action does, so the browser calls `router.refresh()`. The counts and the Git panel in the sidebar must change too
- Constraints:
  - A file dropped beside the area would make the browser leave the page. Stop that while the dialog is open
  - Give back the preview's address with `URL.revokeObjectURL` when the file changes or the dialog closes
  - The area must work with the keyboard and be named for screen readers. The progress is read out
- Verification:
  - Throwaway vault with `git init`, never the user's own
  - Upload an image and a PDF by button and by drop. Read both files back, compare them with the originals, and look at `git status`
  - Slow the network down: the bar moves. Cancel halfway: nothing is left in the vault
  - Try 26MB, an empty file, a folder, a `.txt` as Image, and a file that Git ignores
  - Stop the server during an upload: the text and the file are still in the form
  - 1280px and 375px, keyboard only, no console errors. `npm run check` passes
- **Deviations recorded during implementation**:
  - `formatFileSize` is built here, not in 21c: the form shows the size already
  - Every type can now be created, so the list of types the form creates and its own type are gone. The Type list follows the sidebar's order, so File and Image come before URL
  - The dialog's logic moved to `src/hooks/useItemCreate.ts`, as with two ways to save it was too much for one component
  - The title from a file's name and the 25MB limit are shared with the upload route, so the form and the server can't differ
  - A title that came from a file changes or goes with that file. Only a typed one stays
  - A file that isn't an image is kept with its message when the type is Image, so changing the type to File is enough
  - A file that changed or moved after it was chosen gets its own message. The browser reports it as a lost connection
  - `src/lib/dropped-file.ts` and `src/hooks/useBlockFileDrop.ts` added for what is dropped in and beside the area. The code editor still takes a dropped text file
  - The discard question says "What you entered", as a chosen file isn't typed
  - After Save the focus goes to the progress bar, not to Cancel upload, where a second Enter would stop the upload
  - A refused file doesn't replace one that was chosen before. The message then names both, as it looked as if the chosen file was wrong
  - `createAssetItem` takes the request's `signal`, and removes the file again when the upload was cancelled after its last byte. Measured: 0 of 15 such uploads are saved now, and all 15 were before. The server hears of it 1 to 5 ms late, so a check in the route itself did nothing
  - The page also refreshes after a cancel, as an item that was almost saved still can be

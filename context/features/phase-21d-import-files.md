# Phase 21d — Import Files

## Status

Completed

## Goals

- **Import files** in the New Item dialog opens a list: drop files on it, or choose several at once. Dropping several files on the area from 21b opens the same list with them
- `src/lib/import-files.ts`: decides for each file what it becomes. See § Contract. The user can change it before saving
- Each row: the file's name and size, a title that can be edited, a type, a language for snippets and commands, and **Remove**
- **Import** saves them one after another with what is already there: `createItem` for text, the upload route for the rest. Each row shows where it is
- One file that fails doesn't stop the others. Saved rows leave the list, and failed ones stay with the reason and **Try again**
- At the end a toast says "Imported 7 items"

Tests: the type, language and title for many file names and contents, text that isn't valid UTF-8, the size limits, and the order and result when some files fail.

## Contract

| File | Becomes | Title |
| --- | --- | --- |
| `.md`, `.markdown`, `.txt` | Note | The first `#` heading, or the name without its ending |
| Code, in a language from our list | Snippet in that language | The name |
| An image type from 21b | Image | The name |
| Anything else, and text that can't be read as UTF-8 | File | The name |
| Text over the limit for content | File | The name |

| A file that is | Can be changed to |
| --- | --- |
| Text | Snippet, Command, Prompt, Note or File |
| An image | Image or File |
| Anything else | File only |

## States

| State | What shows |
| --- | --- |
| No files yet | The area and the button, with one line on what becomes what |
| Reading the files | The row with a skeleton for its type |
| A folder, an empty file, or over 25MB | The row with the reason. It isn't imported |
| Over 50 files | The first 50, and a line that says so |
| Importing | "3 of 12". **Stop** finishes the current file and keeps the rest in the list |
| Some failed | Only those rows, with their reasons, and "Imported 9 of 12" |
| Closing with files in the list | "Discard this import?" |

- 375px: each row becomes a small block, with the title above the type and the language

## Open Questions

Answered at load on 2026-12-15. Every default stood:

- Where does **Import files** go? **At the top of the New Item dialog**, so the sidebar keeps one button
- A Markdown file that starts with frontmatter: read it or keep it? **Keep it as text**, so nothing is lost. DevVault writes its own frontmatter above it
- Tags or a description for all imported files at once? **No**. They can be added in the drawer
- Windows line endings? **Changed to the usual ones**, as the first edit would do it anyway

## Out of Scope

- Whole folders, ZIP files, and exports from other apps
- Copying Markdown files into the vault by hand, which already works
- Choosing a collection: phase 22

## Notes

- Depends on: 21b for uploads and the area, 21c for `languageForFile`
- Answered on 2026-12-15: several files at once, with a list to check before saving
- Each `createItem` reads the vault and refreshes the page. **Measure 50 files on a vault of 1,000 items.** If it takes more than about 10 seconds, add one action that takes a list, and write the numbers here
- Saving one after another is needed: two files with one title must get two names, and Git runs one write at a time anyway
- Constraints:
  - Only the browser reads the chosen files. No path from the user's computer is ever sent, only the name
  - The language of a snippet must be one from `src/lib/languages.ts`, or the form shows it wrongly later
- Verification:
  - Throwaway vault with `git init`, never the user's own
  - Import about 20 mixed files: Markdown, TypeScript, Python, a Dockerfile, JSON, a PNG, a PDF, a text file in an old encoding, a name with Turkish letters, and two files of one name. Read each result from disk
  - Change some types first, and remove a row
  - Make one fail with a file that Git ignores, then try again. Stop halfway. Stop the server halfway
  - 1280px and 375px, keyboard only, no console errors. `npm run check` passes

**Deviations recorded during implementation:**

- Measured on 2026-12-15, 50 small TypeScript files from the notes page of a vault of 1,000 items, in a production build: 21 seconds one by one with `createItem`. Reading the vault takes about 120 ms, and each file read it twice, to save and to refresh the page
- So text files go to a new `createItems` action in batches of 10, which reads the vault and refreshes the page once per batch: 6.2 seconds for the same 50. Images and other files still go one by one through the upload route
- A batch also ends before its text passes 1,000,000 characters, the most one item holds: the action's 4 MB body limit is sized for one item. Five 875 KB files went in five requests
- Stop finishes the current batch, up to 10 text files, not one file. The count moves per batch: "Importing 10 of 50"
- The save of one new item was split out of `createItem` (`writeItemFile` in `mutations.ts`), so a batch picks free names from one read
- **Back** in the dialog's header returns to the item form. The form and the list both keep what is in them
